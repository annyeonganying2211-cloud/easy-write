import { Hono } from 'hono';
import type { Env } from '../env';
import { batchD1, getDatabaseProviderInfo } from '../db/d1';
import {
  createRateLimiter,
  extractClientIp,
  isValidEntityId,
  listActiveUserSessions,
  listRecentSecurityAuditLogs,
  maskIpAddress,
  parseDeviceLabel,
  recordSecurityAuditEvent,
  requireAuthMiddleware,
  revokeOtherUserSessions,
  revokeUserSession,
  type AppVariables,
} from '../middleware/security';
import { ensureUserProfile, safeJsonParse } from '../services/workspaceService';

export const securityRoutes = new Hono<{ Bindings: Env; Variables: AppVariables }>();

const securityApiLimiter = createRateLimiter({
  name: 'security-api',
  windowMs: 5 * 60 * 1000,
  maxRequests: 180,
});

const ALLOWED_CLIENT_AUDIT_EVENTS = new Set([
  'backup_json_exported',
  'backup_json_restored',
  'idle_timeout_logout',
]);

securityRoutes.get('/api/security/overview', securityApiLimiter, requireAuthMiddleware, async (c) => {
  try {
    const user = c.get('authUser');
    const currentSession = c.get('authSession');

    const [sessions, auditLogs] = await Promise.all([
      listActiveUserSessions(c.env.DB, user.id),
      listRecentSecurityAuditLogs(c.env.DB, user.id),
    ]);

    return c.json({
      success: true,
      data: {
        currentSessionId: currentSession.id,
        emailVerified: user.emailVerified,
        database: getDatabaseProviderInfo(c.env),
        sessions: sessions.map((s) => ({
          sessionId: s.session_id,
          deviceLabel: s.device_label,
          ipMasked: s.ip_masked,
          riskLevel: s.risk_level,
          riskReasons: safeJsonParse<string[]>(s.risk_reasons_json, []),
          createdAt: s.created_at,
          lastSeenAt: s.last_seen_at,
          expiresAt: s.expires_at,
          isCurrent: s.session_id === currentSession.id,
        })),
        auditLogs: auditLogs.map((log) => ({
          id: log.id,
          eventType: log.event_type,
          riskLevel: log.risk_level,
          deviceLabel: log.device_label,
          ipMasked: log.ip_masked,
          details: safeJsonParse<Record<string, unknown>>(log.details_json, {}),
          createdAt: log.created_at,
        })),
      },
    });
  } catch (err) {
    console.error('Security overview error:', err);
    return c.json({ success: false, error: 'Failed to load security overview.' }, 500);
  }
});

securityRoutes.post(
  '/api/security/sessions/:sessionId/revoke',
  securityApiLimiter,
  requireAuthMiddleware,
  async (c) => {
    try {
      const user = c.get('authUser');
      const sessionId = c.req.param('sessionId');
      if (!isValidEntityId(sessionId)) {
        return c.json({ success: false, error: 'Invalid session ID.' }, 400);
      }

      const revoked = await revokeUserSession(c.env.DB, user.id, sessionId);
      if (revoked) {
        await recordSecurityAuditEvent(c.env.DB, {
          ownerUid: user.id,
          eventType: 'session_revoked',
          riskLevel: 'low',
          deviceLabel: parseDeviceLabel(c.req.header('user-agent') || null),
          ipMasked: maskIpAddress(extractClientIp(c.req.raw)),
          details: { revokedSessionId: sessionId.slice(0, 12) },
        });
      }

      return c.json({ success: true, revoked });
    } catch (err) {
      console.error('Revoke session error:', err);
      return c.json({ success: false, error: 'Failed to revoke session.' }, 500);
    }
  }
);

securityRoutes.post(
  '/api/security/sessions/revoke-others',
  securityApiLimiter,
  requireAuthMiddleware,
  async (c) => {
    try {
      const user = c.get('authUser');
      const currentSession = c.get('authSession');
      const count = await revokeOtherUserSessions(c.env.DB, user.id, currentSession.id);

      await recordSecurityAuditEvent(c.env.DB, {
        ownerUid: user.id,
        eventType: 'sessions_revoked_others',
        riskLevel: 'low',
        deviceLabel: parseDeviceLabel(c.req.header('user-agent') || null),
        ipMasked: maskIpAddress(extractClientIp(c.req.raw)),
        details: { revokedCount: count },
      });

      return c.json({ success: true, revokedCount: count });
    } catch (err) {
      console.error('Revoke other sessions error:', err);
      return c.json({ success: false, error: 'Failed to revoke other sessions.' }, 500);
    }
  }
);

securityRoutes.post('/api/security/audit', securityApiLimiter, requireAuthMiddleware, async (c) => {
  try {
    const user = c.get('authUser');
    const body = (await c.req.json().catch(() => ({}))) as {
      eventType?: string;
      details?: Record<string, unknown>;
    };
    const eventType = typeof body?.eventType === 'string' ? body.eventType.trim() : '';
    if (!ALLOWED_CLIENT_AUDIT_EVENTS.has(eventType)) {
      return c.json({ success: false, error: 'Unsupported audit event type.' }, 400);
    }
    const details =
      body?.details && typeof body.details === 'object' && !Array.isArray(body.details)
        ? body.details
        : {};

    await recordSecurityAuditEvent(c.env.DB, {
      ownerUid: user.id,
      eventType,
      riskLevel: 'low',
      deviceLabel: parseDeviceLabel(c.req.header('user-agent') || null),
      ipMasked: maskIpAddress(extractClientIp(c.req.raw)),
      details,
    });

    return c.json({ success: true });
  } catch (err) {
    console.error('Audit log error:', err);
    return c.json({ success: false, error: 'Failed to record audit event.' }, 500);
  }
});

// Account profile management (synchronizes Better Auth `user` table and EasyWrite `users` profile)
securityRoutes.put('/api/account/profile', securityApiLimiter, requireAuthMiddleware, async (c) => {
  try {
    const user = c.get('authUser');
    const body = (await c.req.json().catch(() => ({}))) as { name?: string };
    const nextName = typeof body?.name === 'string' ? body.name.trim().slice(0, 100) : '';
    if (!nextName || nextName.length < 1) {
      return c.json({ success: false, error: 'Display name is required.' }, 400);
    }

    await ensureUserProfile(c.env.DB, user);
    const nowMs = Date.now();
    const nowIso = new Date().toISOString();

    await batchD1(c.env.DB, [
      {
        sql: `UPDATE "user" SET name = ?, updated_at = ? WHERE id = ?`,
        params: [nextName, nowMs, user.id],
      },
      {
        sql: `UPDATE users SET display_name = ?, updated_at = ? WHERE uid = ?`,
        params: [nextName, nowIso, user.id],
      },
    ]);

    await recordSecurityAuditEvent(c.env.DB, {
      ownerUid: user.id,
      eventType: 'account_profile_updated',
      riskLevel: 'low',
      deviceLabel: parseDeviceLabel(c.req.header('user-agent') || null),
      ipMasked: maskIpAddress(extractClientIp(c.req.raw)),
    });

    return c.json({
      success: true,
      data: {
        ...user,
        name: nextName,
      },
    });
  } catch (err) {
    console.error('Update account profile error:', err);
    return c.json({ success: false, error: 'Failed to update account profile.' }, 500);
  }
});
