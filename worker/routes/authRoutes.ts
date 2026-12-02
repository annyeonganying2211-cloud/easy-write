import { Hono } from 'hono';
import type { Env } from '../env';
import { createAuth, getAuthCapabilities } from '../auth/betterAuth';
import { getDatabaseProviderInfo } from '../db/d1';
import {
  createRateLimiter,
  extractClientIp,
  listActiveUserSessions,
  maskIpAddress,
  parseDeviceLabel,
  recordSecurityAuditEvent,
  requireAuthMiddleware,
  revokeUserSession,
  syncUserSessionRisk,
  type AppVariables,
} from '../middleware/security';
import { ensureUserProfile } from '../services/workspaceService';

export const authRoutes = new Hono<{ Bindings: Env; Variables: AppVariables }>();

const authMutationLimiter = createRateLimiter({
  name: 'auth-mutation',
  windowMs: 15 * 60 * 1000,
  maxRequests: 35,
  persistentD1: true,
});

const authSessionLimiter = createRateLimiter({
  name: 'auth-session',
  windowMs: 15 * 60 * 1000,
  maxRequests: 80,
});

// Public capability discovery (zero secrets exposed)
authRoutes.get('/api/auth/capabilities', (c) => {
  return c.json({
    success: true,
    data: getAuthCapabilities(c.env, c.req.raw),
  });
});

// Safe static popup completion page used ONLY when OAuth is initiated from an embedded iframe preview
authRoutes.get('/api/auth/oauth-popup-complete', (c) => {
  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>EasyWrite — Sign-In Complete</title>
  </head>
  <body style="font-family:system-ui,-apple-system,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;background:#fafafa;color:#171717;">
    <div style="text-align:center;padding:24px;">
      <p style="font-size:15px;font-weight:600;margin:0 0 8px;">EasyWrite authentication complete</p>
      <p style="font-size:13px;color:#525252;margin:0;">You can close this window if it does not close automatically.</p>
    </div>
    <script>
      (function () {
        try {
          if (window.opener && !window.opener.closed) {
            window.opener.postMessage({ type: 'EASYWRITE_OAUTH_COMPLETE' }, window.location.origin);
            window.close();
            return;
          }
        } catch (e) {}
        window.location.replace('/');
      })();
    </script>
  </body>
</html>`;
  return c.html(html, 200);
});

// Synchronize Better Auth session with D1 user profile + risk registry
authRoutes.post('/api/auth/session', authSessionLimiter, requireAuthMiddleware, async (c) => {
  try {
    const user = c.get('authUser');
    const session = c.get('authSession');
    await ensureUserProfile(c.env.DB, user);

    const { sessionRecord, risk } = await syncUserSessionRisk(c.env, {
      user,
      session,
      request: c.req.raw,
    });

    const activeSessions = await listActiveUserSessions(c.env.DB, user.id);

    return c.json({
      success: true,
      data: {
        sessionId: sessionRecord.session_id,
        deviceLabel: sessionRecord.device_label,
        ipMasked: sessionRecord.ip_masked,
        createdAt: sessionRecord.created_at,
        expiresAt: sessionRecord.expires_at,
        emailVerified: user.emailVerified,
        risk,
        activeSessionCount: activeSessions.length,
        database: getDatabaseProviderInfo(c.env),
        user,
      },
    });
  } catch (err) {
    console.error('Session initialization failed:', err);
    return c.json(
      {
        success: false,
        error: 'Failed to initialize secure session.',
      },
      500
    );
  }
});

// Explicit logout: revokes D1 session, writes audit log, and clears Better Auth cookie
authRoutes.post('/api/auth/logout', authSessionLimiter, requireAuthMiddleware, async (c) => {
  try {
    const user = c.get('authUser');
    const session = c.get('authSession');
    const body = (await c.req.json().catch(() => ({}))) as {
      sessionId?: string;
      reason?: string;
    };

    const targetSessionId =
      typeof body?.sessionId === 'string' && body.sessionId.trim()
        ? body.sessionId.trim()
        : session.id;

    await revokeUserSession(c.env.DB, user.id, targetSessionId);

    await recordSecurityAuditEvent(c.env.DB, {
      ownerUid: user.id,
      eventType: body?.reason === 'idle_timeout' ? 'idle_timeout_logout' : 'logout',
      riskLevel: 'low',
      deviceLabel: parseDeviceLabel(c.req.header('user-agent') || null),
      ipMasked: maskIpAddress(extractClientIp(c.req.raw)),
    });

    // Clear Better Auth session cookies cleanly via Better Auth sign-out endpoint
    try {
      const auth = createAuth(c.env, c.req.raw);
      const signOutReq = new Request(new URL('/api/auth/sign-out', c.req.url).toString(), {
        method: 'POST',
        headers: c.req.raw.headers,
      });
      const signOutRes = await auth.handler(signOutReq);
      const setCookies =
        typeof signOutRes.headers.getSetCookie === 'function'
          ? signOutRes.headers.getSetCookie()
          : [];
      for (const cookie of setCookies) {
        c.header('Set-Cookie', cookie, { append: true });
      }
      if (setCookies.length === 0) {
        const single = signOutRes.headers.get('set-cookie');
        if (single) c.header('Set-Cookie', single, { append: true });
      }
    } catch {
      // Session is already deleted in D1; cookie clear failure is non-fatal
    }

    return c.json({ success: true });
  } catch (err) {
    console.error('Logout error:', err);
    return c.json({ success: false, error: 'Failed to close session.' }, 500);
  }
});

// Rate limit Better Auth sign-in initiation and OAuth callback endpoints
authRoutes.post('/api/auth/sign-in/*', authMutationLimiter);
authRoutes.get('/api/auth/callback/*', authMutationLimiter);

// Catch-all delegation to Better Auth native Fetch handler
authRoutes.all('/api/auth/*', async (c) => {
  try {
    const auth = createAuth(c.env, c.req.raw);
    return await auth.handler(c.req.raw);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Authentication service error.';
    console.error('Better Auth handler error:', message);
    return c.json(
      {
        success: false,
        error: message,
      },
      500
    );
  }
});
