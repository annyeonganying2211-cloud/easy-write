import type { MiddlewareHandler } from 'hono';
import type { D1Database } from '@cloudflare/workers-types';
import type { Env } from '../env';
import { batchD1, executeD1, queryD1, queryOneD1 } from '../db/d1';
import {
  getAllowedOrigins,
  getVerifiedSessionFromRequest,
  resolveRequestBaseUrl,
  type VerifiedAuthSession,
  type VerifiedAuthUser,
} from '../auth/betterAuth';

export type RiskLevel = 'low' | 'medium' | 'high';

export interface AppVariables {
  authUser: VerifiedAuthUser;
  authSession: VerifiedAuthSession;
}

export interface UserSessionRecord {
  session_id: string;
  owner_uid: string;
  device_label: string;
  device_hash: string;
  ip_hash: string;
  ip_masked: string;
  risk_level: RiskLevel;
  risk_reasons_json: string;
  created_at: string;
  last_seen_at: string;
  expires_at: string;
  revoked_at: string | null;
}

export interface SecurityAuditRecord {
  id: string;
  owner_uid: string;
  event_type: string;
  risk_level: RiskLevel;
  device_label: string;
  ip_masked: string;
  details_json: string;
  created_at: string;
}

export interface LoginRiskAssessment {
  riskLevel: RiskLevel;
  riskScore: number;
  reasons: string[];
  isNewDevice: boolean;
  isNewNetwork: boolean;
}

// ============================================================================
// Web Crypto Persistent HMAC Fingerprinting (No Node.js crypto, No per-boot randomness)
// ============================================================================

const encoder = new TextEncoder();

function toHex(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

export async function hashIdentifier(env: Env, value: string): Promise<string> {
  const secretSource =
    env.FINGERPRINT_SECRET?.trim() || `easywrite-fp-v1:${env.BETTER_AUTH_SECRET || ''}`;
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secretSource),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(value));
  return toHex(signature).slice(0, 32);
}

export async function hmacSha1Hex(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-1' },
    false,
    ['sign']
  );
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(message));
  return toHex(signature);
}

export function generateId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID().replace(/-/g, '').slice(0, 14)}`;
}

export function isValidEntityId(id: unknown): id is string {
  return typeof id === 'string' && /^[a-zA-Z0-9_\-]{1,128}$/.test(id);
}

export function extractClientIp(request: Request): string {
  const cfIp = request.headers.get('cf-connecting-ip');
  if (cfIp && cfIp.trim()) return cfIp.trim().slice(0, 64);

  const xff = request.headers.get('x-forwarded-for');
  if (xff && xff.trim()) return xff.split(',')[0].trim().slice(0, 64);

  return 'unknown';
}

export function maskIpAddress(rawIp: string): string {
  const ip = rawIp.replace(/^::ffff:/, '').trim();
  if (!ip || ip === 'unknown') return 'Unknown network';
  if (ip === '::1' || ip === '127.0.0.1') return 'Localhost';
  if (ip.includes('.')) {
    const parts = ip.split('.');
    if (parts.length === 4) {
      return `${parts[0]}.${parts[1]}.***.***`;
    }
  }
  if (ip.includes(':')) {
    const parts = ip.split(':').filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0]}:${parts[1]}:****`;
    }
  }
  return 'Masked network';
}

export function parseDeviceLabel(userAgentHeader: string | null): string {
  const ua = userAgentHeader || '';
  if (!ua) return 'Unknown browser';

  let browser = 'Browser';
  if (/Edg\//i.test(ua)) browser = 'Edge';
  else if (/Chrome\//i.test(ua) && !/Chromium/i.test(ua)) browser = 'Chrome';
  else if (/Firefox\//i.test(ua)) browser = 'Firefox';
  else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browser = 'Safari';

  let os = 'Unknown OS';
  if (/Windows NT/i.test(ua)) os = 'Windows';
  else if (/Mac OS X|Macintosh/i.test(ua)) os = 'macOS';
  else if (/Android/i.test(ua)) os = 'Android';
  else if (/iPhone|iPad|iPod/i.test(ua)) os = 'iOS';
  else if (/Linux/i.test(ua)) os = 'Linux';

  return `${browser} on ${os}`;
}

// ============================================================================
// Security Response Headers & Strict Same-Origin CSRF Guard
// ============================================================================

export const securityHeadersMiddleware: MiddlewareHandler<{ Bindings: Env }> = async (c, next) => {
  await next();

  c.header('X-Content-Type-Options', 'nosniff');
  c.header('Referrer-Policy', 'strict-origin-when-cross-origin');
  c.header('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  c.header('X-DNS-Prefetch-Control', 'off');

  const baseUrl = resolveRequestBaseUrl(c.env, c.req.raw);
  if (baseUrl.startsWith('https://')) {
    c.header('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }

  if (c.req.path.startsWith('/api/')) {
    c.header('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    c.header('Pragma', 'no-cache');
  }
};

export const sameOriginGuardMiddleware: MiddlewareHandler<{ Bindings: Env }> = async (c, next) => {
  if (!c.req.path.startsWith('/api/')) return next();
  const method = c.req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    return next();
  }

  const origin = c.req.header('origin');
  if (!origin) return next();

  const allowedOrigins = new Set<string>(getAllowedOrigins(c.env, c.req.raw));

  try {
    const normalizedOrigin = new URL(origin).origin;
    if (allowedOrigins.size > 0 && !allowedOrigins.has(normalizedOrigin)) {
      return c.json(
        {
          success: false,
          code: 'origin_mismatch',
          error: 'Cross-origin mutation request blocked for account safety.',
        },
        403
      );
    }
  } catch {
    return c.json(
      {
        success: false,
        code: 'invalid_origin',
        error: 'Invalid request origin.',
      },
      403
    );
  }

  return next();
};

// ============================================================================
// Sliding-Window Rate Limiter (D1-backed for sensitive endpoints, memory for general)
// ============================================================================

const isolateRateBuckets = new Map<string, number[]>();

export function createRateLimiter(options: {
  name: string;
  windowMs: number;
  maxRequests: number;
  persistentD1?: boolean;
}): MiddlewareHandler<{ Bindings: Env }> {
  return async (c, next) => {
    const ip = extractClientIp(c.req.raw);
    const ipHash = await hashIdentifier(c.env, ip);
    const bucketKey = `${options.name}:${ipHash}`;
    const now = Date.now();
    const cutoff = now - options.windowMs;

    if (options.persistentD1) {
      try {
        const existingRow = await queryOneD1<{ timestamps_json: string }>(
          c.env.DB,
          `SELECT timestamps_json FROM rate_limit_buckets WHERE bucket_key = ?`,
          [bucketKey]
        );
        let timestamps: number[] = [];
        if (existingRow?.timestamps_json) {
          try {
            const parsed = JSON.parse(existingRow.timestamps_json);
            if (Array.isArray(parsed)) {
              timestamps = parsed.filter((t) => typeof t === 'number' && t > cutoff);
            }
          } catch {
            timestamps = [];
          }
        }

        if (timestamps.length >= options.maxRequests) {
          const oldest = timestamps[0] || now;
          const retryAfterSec = Math.max(1, Math.ceil((oldest + options.windowMs - now) / 1000));
          c.header('Retry-After', String(retryAfterSec));
          return c.json(
            {
              success: false,
              code: 'rate_limit_exceeded',
              error: 'Too many requests. Please wait a moment before trying again.',
            },
            429
          );
        }

        timestamps.push(now);
        await executeD1(
          c.env.DB,
          `INSERT INTO rate_limit_buckets (bucket_key, timestamps_json, updated_at)
           VALUES (?, ?, ?)
           ON CONFLICT(bucket_key) DO UPDATE SET timestamps_json = excluded.timestamps_json, updated_at = excluded.updated_at`,
          [bucketKey, JSON.stringify(timestamps.slice(-options.maxRequests)), now]
        );
        return next();
      } catch {
        // Fall through to in-isolate bucket if D1 rate_limit table is temporarily unavailable
      }
    }

    const existing = (isolateRateBuckets.get(bucketKey) || []).filter((ts) => ts > cutoff);
    if (existing.length >= options.maxRequests) {
      const oldest = existing[0] || now;
      const retryAfterSec = Math.max(1, Math.ceil((oldest + options.windowMs - now) / 1000));
      c.header('Retry-After', String(retryAfterSec));
      return c.json(
        {
          success: false,
          code: 'rate_limit_exceeded',
          error: 'Too many requests. Please wait a moment before trying again.',
        },
        429
      );
    }

    existing.push(now);
    if (isolateRateBuckets.size > 4000) {
      isolateRateBuckets.clear();
    }
    isolateRateBuckets.set(bucketKey, existing);
    return next();
  };
}

// ============================================================================
// Audit Logging, Login Risk Assessment & Session Registry (Cloudflare D1)
// ============================================================================

export async function recordSecurityAuditEvent(
  db: D1Database,
  params: {
    ownerUid: string;
    eventType: string;
    riskLevel: RiskLevel;
    deviceLabel: string;
    ipMasked: string;
    details?: Record<string, unknown>;
  }
): Promise<void> {
  const id = generateId('sec');
  const nowIso = new Date().toISOString();

  await batchD1(db, [
    {
      sql: `INSERT INTO security_audit_logs
              (id, owner_uid, event_type, risk_level, device_label, ip_masked, details_json, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      params: [
        id,
        params.ownerUid,
        params.eventType,
        params.riskLevel,
        params.deviceLabel.slice(0, 120),
        params.ipMasked.slice(0, 64),
        JSON.stringify(params.details || {}),
        nowIso,
      ],
    },
    {
      sql: `DELETE FROM security_audit_logs
            WHERE owner_uid = ?
              AND id NOT IN (
                SELECT id FROM security_audit_logs
                WHERE owner_uid = ?
                ORDER BY created_at DESC
                LIMIT 100
              )`,
      params: [params.ownerUid, params.ownerUid],
    },
  ]);
}

export async function assessLoginRisk(
  db: D1Database,
  params: {
    user: VerifiedAuthUser;
    deviceHash: string;
    ipHash: string;
  }
): Promise<LoginRiskAssessment> {
  const priorSessions = await queryD1<UserSessionRecord>(
    db,
    `SELECT session_id, device_hash, ip_hash, revoked_at, expires_at, created_at
     FROM user_sessions
     WHERE owner_uid = ?
     ORDER BY created_at DESC
     LIMIT 30`,
    [params.user.id]
  );

  const nowMs = Date.now();
  const activeSessions = priorSessions.filter(
    (s) => !s.revoked_at && Date.parse(s.expires_at) > nowMs
  );

  const hasPriorHistory = priorSessions.length > 0;
  const knownDevice = priorSessions.some((s) => s.device_hash === params.deviceHash);
  const knownNetwork = priorSessions.some((s) => s.ip_hash === params.ipHash);

  const isNewDevice = hasPriorHistory && !knownDevice;
  const isNewNetwork = hasPriorHistory && !knownNetwork;

  let riskScore = 0;
  const reasons: string[] = [];

  if (!params.user.emailVerified) {
    riskScore += 15;
    reasons.push('unverified_email');
  }

  if (isNewDevice) {
    riskScore += 30;
    reasons.push('new_device');
  }

  if (isNewNetwork) {
    riskScore += 25;
    reasons.push('new_network');
  }

  if (activeSessions.length >= 4) {
    riskScore += 20;
    reasons.push('many_active_sessions');
  }

  const tenMinAgo = nowMs - 10 * 60 * 1000;
  const recentLoginCount = priorSessions.filter(
    (s) => Date.parse(s.created_at) >= tenMinAgo
  ).length;
  if (recentLoginCount >= 5) {
    riskScore += 25;
    reasons.push('rapid_sign_in_velocity');
  }

  let riskLevel: RiskLevel = 'low';
  if (riskScore >= 60) {
    riskLevel = 'high';
  } else if (riskScore >= 30) {
    riskLevel = 'medium';
  }

  return {
    riskLevel,
    riskScore,
    reasons,
    isNewDevice,
    isNewNetwork,
  };
}

export async function syncUserSessionRisk(
  env: Env,
  params: {
    user: VerifiedAuthUser;
    session: VerifiedAuthSession;
    request: Request;
  }
): Promise<{
  sessionRecord: UserSessionRecord;
  risk: LoginRiskAssessment;
}> {
  const rawIp = extractClientIp(params.request);
  const ipMasked = maskIpAddress(rawIp);
  const ipHash = await hashIdentifier(env, rawIp);
  const ua = params.request.headers.get('user-agent') || '';
  const deviceLabel = parseDeviceLabel(ua);
  const deviceHash = await hashIdentifier(env, `${deviceLabel}|${ua.slice(0, 120)}`);
  const nowIso = new Date().toISOString();

  const existing = await queryOneD1<UserSessionRecord>(
    env.DB,
    `SELECT * FROM user_sessions WHERE session_id = ? AND owner_uid = ?`,
    [params.session.id, params.user.id]
  );

  if (existing && !existing.revoked_at) {
    await executeD1(
      env.DB,
      `UPDATE user_sessions
       SET last_seen_at = ?, ip_masked = ?, ip_hash = ?, expires_at = ?
       WHERE session_id = ? AND owner_uid = ?`,
      [nowIso, ipMasked, ipHash, params.session.expiresAt, existing.session_id, params.user.id]
    );
    const parsedReasons: string[] = (() => {
      try {
        const parsed = JSON.parse(existing.risk_reasons_json || '[]');
        return Array.isArray(parsed) ? parsed : [];
      } catch {
        return [];
      }
    })();
    return {
      sessionRecord: {
        ...existing,
        last_seen_at: nowIso,
        ip_masked: ipMasked,
        ip_hash: ipHash,
        expires_at: params.session.expiresAt,
      },
      risk: {
        riskLevel: (existing.risk_level as RiskLevel) || 'low',
        riskScore: existing.risk_level === 'high' ? 65 : existing.risk_level === 'medium' ? 35 : 0,
        reasons: parsedReasons,
        isNewDevice: parsedReasons.includes('new_device'),
        isNewNetwork: parsedReasons.includes('new_network'),
      },
    };
  }

  const risk = await assessLoginRisk(env.DB, {
    user: params.user,
    deviceHash,
    ipHash,
  });

  await batchD1(env.DB, [
    {
      sql: `INSERT INTO user_sessions
              (session_id, owner_uid, device_label, device_hash, ip_hash, ip_masked, risk_level, risk_reasons_json, created_at, last_seen_at, expires_at, revoked_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)
            ON CONFLICT(session_id) DO UPDATE SET
              last_seen_at = excluded.last_seen_at,
              ip_hash = excluded.ip_hash,
              ip_masked = excluded.ip_masked,
              expires_at = excluded.expires_at`,
      params: [
        params.session.id,
        params.user.id,
        deviceLabel,
        deviceHash,
        ipHash,
        ipMasked,
        risk.riskLevel,
        JSON.stringify(risk.reasons),
        nowIso,
        nowIso,
        params.session.expiresAt,
      ],
    },
    {
      sql: `DELETE FROM user_sessions
            WHERE owner_uid = ?
              AND session_id NOT IN (
                SELECT session_id FROM user_sessions
                WHERE owner_uid = ?
                ORDER BY created_at DESC
                LIMIT 25
              )`,
      params: [params.user.id, params.user.id],
    },
  ]);

  await recordSecurityAuditEvent(env.DB, {
    ownerUid: params.user.id,
    eventType: risk.isNewDevice ? 'login_new_device' : 'login_verified',
    riskLevel: risk.riskLevel,
    deviceLabel,
    ipMasked,
    details: {
      riskScore: risk.riskScore,
      reasons: risk.reasons,
      emailVerified: params.user.emailVerified,
    },
  });

  return {
    sessionRecord: {
      session_id: params.session.id,
      owner_uid: params.user.id,
      device_label: deviceLabel,
      device_hash: deviceHash,
      ip_hash: ipHash,
      ip_masked: ipMasked,
      risk_level: risk.riskLevel,
      risk_reasons_json: JSON.stringify(risk.reasons),
      created_at: nowIso,
      last_seen_at: nowIso,
      expires_at: params.session.expiresAt,
      revoked_at: null,
    },
    risk,
  };
}

export async function listActiveUserSessions(
  db: D1Database,
  ownerUid: string
): Promise<UserSessionRecord[]> {
  const nowIso = new Date().toISOString();
  const nowMs = Date.now();
  // Return sessions that exist in Better Auth's active `session` table AND are not revoked
  return queryD1<UserSessionRecord>(
    db,
    `SELECT us.session_id, us.owner_uid, us.device_label, us.device_hash, us.ip_hash, us.ip_masked,
            us.risk_level, us.risk_reasons_json, us.created_at, us.last_seen_at, us.expires_at, us.revoked_at
     FROM user_sessions us
     INNER JOIN "session" s ON s.id = us.session_id AND s.user_id = us.owner_uid
     WHERE us.owner_uid = ? AND us.revoked_at IS NULL AND us.expires_at > ? AND s.expires_at > ?
     ORDER BY us.last_seen_at DESC
     LIMIT 20`,
    [ownerUid, nowIso, nowMs]
  );
}

export async function listRecentSecurityAuditLogs(
  db: D1Database,
  ownerUid: string
): Promise<SecurityAuditRecord[]> {
  return queryD1<SecurityAuditRecord>(
    db,
    `SELECT id, owner_uid, event_type, risk_level, device_label, ip_masked, details_json, created_at
     FROM security_audit_logs
     WHERE owner_uid = ?
     ORDER BY created_at DESC
     LIMIT 25`,
    [ownerUid]
  );
}

export async function revokeUserSession(
  db: D1Database,
  ownerUid: string,
  sessionId: string
): Promise<boolean> {
  if (!isValidEntityId(sessionId)) return false;
  const target = await queryOneD1<{ id: string }>(
    db,
    `SELECT id FROM "session" WHERE id = ? AND user_id = ?`,
    [sessionId, ownerUid]
  );
  const nowIso = new Date().toISOString();
  await batchD1(db, [
    {
      sql: `DELETE FROM "session" WHERE id = ? AND user_id = ?`,
      params: [sessionId, ownerUid],
    },
    {
      sql: `UPDATE user_sessions SET revoked_at = ? WHERE session_id = ? AND owner_uid = ? AND revoked_at IS NULL`,
      params: [nowIso, sessionId, ownerUid],
    },
  ]);
  return Boolean(target);
}

export async function revokeOtherUserSessions(
  db: D1Database,
  ownerUid: string,
  keepSessionId: string
): Promise<number> {
  if (!isValidEntityId(keepSessionId)) return 0;
  const others = await queryD1<{ id: string }>(
    db,
    `SELECT id FROM "session" WHERE user_id = ? AND id != ?`,
    [ownerUid, keepSessionId]
  );
  if (others.length === 0) return 0;

  const nowIso = new Date().toISOString();
  await batchD1(db, [
    {
      sql: `DELETE FROM "session" WHERE user_id = ? AND id != ?`,
      params: [ownerUid, keepSessionId],
    },
    {
      sql: `UPDATE user_sessions SET revoked_at = ? WHERE owner_uid = ? AND session_id != ? AND revoked_at IS NULL`,
      params: [nowIso, ownerUid, keepSessionId],
    },
  ]);
  return others.length;
}

// ============================================================================
// Strict Authentication Middleware (No Silent Missing-Session Bypass)
// ============================================================================

export const requireAuthMiddleware: MiddlewareHandler<{
  Bindings: Env;
  Variables: AppVariables;
}> = async (c, next) => {
  const verified = await getVerifiedSessionFromRequest(c.env, c.req.raw);
  if (!verified) {
    return c.json(
      {
        success: false,
        code: 'auth_required',
        error: 'Authentication required. Please sign in again.',
      },
      401
    );
  }

  // Strictly verify the session has not been marked revoked in user_sessions
  const sessionTrack = await queryOneD1<{ revoked_at: string | null }>(
    c.env.DB,
    `SELECT revoked_at FROM user_sessions WHERE session_id = ? AND owner_uid = ?`,
    [verified.session.id, verified.user.id]
  );
  if (sessionTrack && sessionTrack.revoked_at) {
    await executeD1(c.env.DB, `DELETE FROM "session" WHERE id = ? AND user_id = ?`, [
      verified.session.id,
      verified.user.id,
    ]);
    return c.json(
      {
        success: false,
        code: 'session_revoked',
        error: 'This session has been revoked. Please sign in again.',
      },
      401
    );
  }

  c.set('authUser', verified.user);
  c.set('authSession', verified.session);
  return next();
};
