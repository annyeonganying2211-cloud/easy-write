import crypto from 'crypto';
import type { Request, Response, NextFunction } from 'express';
import { executeD1, queryD1, queryOneD1 } from './d1Client.js';
import { extractSignedSessionToken, verifySignedSessionToken } from './oauth.js';

// Privacy-preserving hashing pepper (env override or random per-boot in-memory key)
const FINGERPRINT_PEPPER =
  process.env.SESSION_FINGERPRINT_PEPPER ||
  process.env.SESSION_SECRET ||
  crypto.randomBytes(32).toString('hex');

const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days max session lifetime

export type RiskLevel = 'low' | 'medium' | 'high';
export type AuthMode = 'google_oauth';

export interface AppUserIdentity {
  uid: string;
  email: string;
  emailVerified: boolean;
  displayName: string;
  photoUrl: string;
  authMode: AuthMode;
  authTime: number;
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

interface ResolvedSessionAuth {
  user: AppUserIdentity;
  sessionId: string;
}

/**
 * MULTI-USER VERIFIED SESSION IDENTITY RESOLVER
 *
 * Security invariants:
 * 1. Identity is ALWAYS resolved server-side from an HMAC-signed session token
 *    (HttpOnly cookie or Authorization Bearer fallback) matched against an active,
 *    non-revoked, non-expired `user_sessions` row joined with `users` in Cloudflare D1.
 * 2. Client-supplied UIDs or emails in headers, query strings, or bodies are NEVER trusted.
 * 3. Every database read/write strictly scopes to `owner_uid = req.authUser.uid`.
 * 4. Unauthenticated, expired, or revoked requests fail closed with HTTP 401.
 */
export async function resolveRequestSession(
  req: Request
): Promise<{ status: 'ok'; data: ResolvedSessionAuth } | { status: 'missing' | 'revoked' }> {
  const rawToken = extractSignedSessionToken(req);
  if (!rawToken) {
    return { status: 'missing' };
  }

  const sessionId = verifySignedSessionToken(rawToken);
  if (!sessionId) {
    return { status: 'revoked' };
  }

  const row = await queryOneD1<{
    session_id: string;
    owner_uid: string;
    expires_at: string;
    revoked_at: string | null;
    created_at: string;
    email: string;
    display_name: string;
    photo_url: string;
    email_verified: number;
  }>(
    `SELECT
       s.session_id,
       s.owner_uid,
       s.expires_at,
       s.revoked_at,
       s.created_at,
       u.email,
       u.display_name,
       u.photo_url,
       u.email_verified
     FROM user_sessions s
     INNER JOIN users u ON u.uid = s.owner_uid
     WHERE s.session_id = ?`,
    [sessionId]
  );

  if (!row || row.revoked_at || Date.parse(row.expires_at) <= Date.now()) {
    return { status: 'revoked' };
  }

  return {
    status: 'ok',
    data: {
      sessionId: row.session_id,
      user: {
        uid: row.owner_uid,
        email: row.email || '',
        emailVerified: Boolean(row.email_verified),
        displayName: row.display_name || 'EasyWrite Author',
        photoUrl: row.photo_url || '',
        authMode: 'google_oauth',
        authTime: Date.parse(row.created_at) || Date.now(),
      },
    },
  };
}

export async function resolveRequestIdentity(req: Request): Promise<AppUserIdentity | null> {
  const resolved = await resolveRequestSession(req);
  return resolved.status === 'ok' ? resolved.data.user : null;
}

export function extractClientIp(req: Request): string {
  const xff = req.headers['x-forwarded-for'];
  if (typeof xff === 'string' && xff.trim()) {
    return xff.split(',')[0].trim().slice(0, 64);
  }
  const cfIp = req.headers['cf-connecting-ip'];
  if (typeof cfIp === 'string' && cfIp.trim()) {
    return cfIp.trim().slice(0, 64);
  }
  return (req.socket?.remoteAddress || 'unknown').slice(0, 64);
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

export function parseDeviceLabel(userAgentHeader: unknown): string {
  const ua = typeof userAgentHeader === 'string' ? userAgentHeader : '';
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

export function hashIdentifier(value: string): string {
  return crypto
    .createHmac('sha256', FINGERPRINT_PEPPER)
    .update(value)
    .digest('hex')
    .slice(0, 32);
}

export function isValidEntityId(id: unknown): id is string {
  return typeof id === 'string' && /^[a-zA-Z0-9_\-]{1,128}$/.test(id);
}

// ============================================================================
// Sliding-Window Rate Limiter (Brute-Force & Abuse Protection)
// ============================================================================

const rateBuckets = new Map<string, number[]>();

export function createRateLimiter(options: {
  name: string;
  windowMs: number;
  maxRequests: number;
}) {
  return (req: Request, res: Response, next: NextFunction) => {
    const ip = extractClientIp(req);
    const key = `${options.name}:${hashIdentifier(ip)}`;
    const now = Date.now();
    const cutoff = now - options.windowMs;

    const existing = (rateBuckets.get(key) || []).filter((ts) => ts > cutoff);
    if (existing.length >= options.maxRequests) {
      const oldest = existing[0] || now;
      const retryAfterSec = Math.max(1, Math.ceil((oldest + options.windowMs - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      return res.status(429).json({
        success: false,
        code: 'rate_limit_exceeded',
        error: 'Too many requests. Please wait a moment before trying again.',
      });
    }

    existing.push(now);
    if (rateBuckets.size > 5000) {
      rateBuckets.clear();
    }
    rateBuckets.set(key, existing);
    return next();
  };
}

// ============================================================================
// Security Response Headers & Origin Guard
// ============================================================================

export function securityHeadersMiddleware(req: Request, res: Response, next: NextFunction) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('X-DNS-Prefetch-Control', 'off');

  if (process.env.NODE_ENV === 'production' || process.env.VERCEL === '1') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }

  // Never allow caching of authenticated /api/* JSON payloads
  if (req.path.startsWith('/api/')) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.setHeader('Pragma', 'no-cache');
  }

  next();
}

export function sameOriginGuardMiddleware(req: Request, res: Response, next: NextFunction) {
  if (!req.path.startsWith('/api/')) return next();
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
    return next();
  }

  const origin = req.headers.origin;
  if (!origin) return next();

  const allowedHosts = new Set<string>();
  const forwardedHost = (req.headers['x-forwarded-host'] as string | undefined)
    ?.split(',')[0]
    ?.trim();
  if (forwardedHost) allowedHosts.add(forwardedHost);
  if (req.headers.host) allowedHosts.add(req.headers.host);

  const configuredOrigins = [
    process.env.APP_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
    process.env.VERCEL_URL,
    process.env.RENDER_EXTERNAL_URL,
    ...(process.env.ALLOWED_ORIGINS || '').split(','),
  ];
  for (const candidate of configuredOrigins) {
    if (!candidate || !candidate.trim()) continue;
    try {
      const trimmed = candidate.trim();
      const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
      allowedHosts.add(new URL(withScheme).host);
    } catch {
      // ignore invalid URL entry
    }
  }

  try {
    const originHost = new URL(origin).host;
    if (allowedHosts.size > 0 && !allowedHosts.has(originHost)) {
      return res.status(403).json({
        success: false,
        code: 'origin_mismatch',
        error: 'Cross-origin mutation request blocked for account safety.',
      });
    }
  } catch {
    return res.status(403).json({
      success: false,
      code: 'invalid_origin',
      error: 'Invalid request origin.',
    });
  }

  return next();
}

// ============================================================================
// Login Risk Assessment & Session Management (Cloudflare D1)
// ============================================================================

export async function recordSecurityAuditEvent(params: {
  ownerUid: string;
  eventType: string;
  riskLevel: RiskLevel;
  deviceLabel: string;
  ipMasked: string;
  details?: Record<string, unknown>;
}): Promise<void> {
  const id = `sec-${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
  const nowIso = new Date().toISOString();
  await executeD1(
    `INSERT INTO security_audit_logs
      (id, owner_uid, event_type, risk_level, device_label, ip_masked, details_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      params.ownerUid,
      params.eventType,
      params.riskLevel,
      params.deviceLabel.slice(0, 120),
      params.ipMasked.slice(0, 64),
      JSON.stringify(params.details || {}),
      nowIso,
    ]
  );

  // Retain most recent 100 audit events per user
  await executeD1(
    `DELETE FROM security_audit_logs
     WHERE owner_uid = ?
       AND id NOT IN (
         SELECT id FROM security_audit_logs
         WHERE owner_uid = ?
         ORDER BY created_at DESC
         LIMIT 100
       )`,
    [params.ownerUid, params.ownerUid]
  );
}

export async function assessLoginRisk(params: {
  user: AppUserIdentity;
  deviceHash: string;
  ipHash: string;
}): Promise<LoginRiskAssessment> {
  const priorSessions = await queryD1<UserSessionRecord>(
    `SELECT session_id, device_hash, ip_hash, revoked_at, expires_at, created_at
     FROM user_sessions
     WHERE owner_uid = ?
     ORDER BY created_at DESC
     LIMIT 30`,
    [params.user.uid]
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
    riskScore += 35;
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

  // Check rapid recent logins in last 10 minutes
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

export async function createOrRefreshUserSession(params: {
  user: AppUserIdentity;
  req: Request;
  existingSessionId?: string | null;
}): Promise<{
  session: UserSessionRecord;
  risk: LoginRiskAssessment;
}> {
  const rawIp = extractClientIp(params.req);
  const ipMasked = maskIpAddress(rawIp);
  const ipHash = hashIdentifier(rawIp);
  const ua = typeof params.req.headers['user-agent'] === 'string' ? params.req.headers['user-agent'] : '';
  const deviceLabel = parseDeviceLabel(ua);
  const deviceHash = hashIdentifier(`${deviceLabel}|${ua.slice(0, 120)}`);
  const nowIso = new Date().toISOString();
  const expiresIso = new Date(Date.now() + SESSION_TTL_MS).toISOString();

  // If caller already holds a valid non-revoked session for the same device, refresh last_seen_at
  if (params.existingSessionId && isValidEntityId(params.existingSessionId)) {
    const existing = await queryOneD1<UserSessionRecord>(
      `SELECT * FROM user_sessions
       WHERE session_id = ? AND owner_uid = ? AND revoked_at IS NULL`,
      [params.existingSessionId, params.user.uid]
    );
    if (existing && Date.parse(existing.expires_at) > Date.now() && existing.device_hash === deviceHash) {
      await executeD1(
        `UPDATE user_sessions
         SET last_seen_at = ?, ip_masked = ?, ip_hash = ?
         WHERE session_id = ? AND owner_uid = ?`,
        [nowIso, ipMasked, ipHash, existing.session_id, params.user.uid]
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
        session: { ...existing, last_seen_at: nowIso, ip_masked: ipMasked, ip_hash: ipHash },
        risk: {
          riskLevel: (existing.risk_level as RiskLevel) || 'low',
          riskScore: existing.risk_level === 'high' ? 65 : existing.risk_level === 'medium' ? 35 : 0,
          reasons: parsedReasons,
          isNewDevice: parsedReasons.includes('new_device'),
          isNewNetwork: parsedReasons.includes('new_network'),
        },
      };
    }
  }

  const risk = await assessLoginRisk({
    user: params.user,
    deviceHash,
    ipHash,
  });

  const sessionId = `sess_${crypto.randomBytes(18).toString('base64url')}`;
  await executeD1(
    `INSERT INTO user_sessions
      (session_id, owner_uid, device_label, device_hash, ip_hash, ip_masked, risk_level, risk_reasons_json, created_at, last_seen_at, expires_at, revoked_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
    [
      sessionId,
      params.user.uid,
      deviceLabel,
      deviceHash,
      ipHash,
      ipMasked,
      risk.riskLevel,
      JSON.stringify(risk.reasons),
      nowIso,
      nowIso,
      expiresIso,
    ]
  );

  // Keep user_sessions table tidy (keep 25 most recent sessions per user)
  await executeD1(
    `DELETE FROM user_sessions
     WHERE owner_uid = ?
       AND session_id NOT IN (
         SELECT session_id FROM user_sessions
         WHERE owner_uid = ?
         ORDER BY created_at DESC
         LIMIT 25
       )`,
    [params.user.uid, params.user.uid]
  );

  await recordSecurityAuditEvent({
    ownerUid: params.user.uid,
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
    session: {
      session_id: sessionId,
      owner_uid: params.user.uid,
      device_label: deviceLabel,
      device_hash: deviceHash,
      ip_hash: ipHash,
      ip_masked: ipMasked,
      risk_level: risk.riskLevel,
      risk_reasons_json: JSON.stringify(risk.reasons),
      created_at: nowIso,
      last_seen_at: nowIso,
      expires_at: expiresIso,
      revoked_at: null,
    },
    risk,
  };
}

export async function validateSessionIfPresent(
  req: Request,
  ownerUid: string
): Promise<{ valid: boolean; sessionId: string | null }> {
  const headerVal = req.headers['x-session-id'];
  const sessionId = typeof headerVal === 'string' ? headerVal.trim() : '';
  if (!sessionId) {
    return { valid: true, sessionId: null };
  }
  if (!isValidEntityId(sessionId)) {
    return { valid: false, sessionId };
  }

  const row = await queryOneD1<UserSessionRecord>(
    `SELECT session_id, owner_uid, expires_at, revoked_at
     FROM user_sessions
     WHERE session_id = ? AND owner_uid = ?`,
    [sessionId, ownerUid]
  );

  if (!row || row.revoked_at || Date.parse(row.expires_at) <= Date.now()) {
    return { valid: false, sessionId };
  }

  return { valid: true, sessionId };
}

export async function listActiveUserSessions(ownerUid: string): Promise<UserSessionRecord[]> {
  const nowIso = new Date().toISOString();
  return queryD1<UserSessionRecord>(
    `SELECT session_id, owner_uid, device_label, device_hash, ip_hash, ip_masked, risk_level, risk_reasons_json, created_at, last_seen_at, expires_at, revoked_at
     FROM user_sessions
     WHERE owner_uid = ? AND revoked_at IS NULL AND expires_at > ?
     ORDER BY last_seen_at DESC
     LIMIT 20`,
    [ownerUid, nowIso]
  );
}

export async function listRecentSecurityAuditLogs(
  ownerUid: string
): Promise<SecurityAuditRecord[]> {
  return queryD1<SecurityAuditRecord>(
    `SELECT id, owner_uid, event_type, risk_level, device_label, ip_masked, details_json, created_at
     FROM security_audit_logs
     WHERE owner_uid = ?
     ORDER BY created_at DESC
     LIMIT 25`,
    [ownerUid]
  );
}

export async function revokeUserSession(
  ownerUid: string,
  sessionId: string
): Promise<boolean> {
  if (!isValidEntityId(sessionId)) return false;
  const nowIso = new Date().toISOString();
  const res = await executeD1(
    `UPDATE user_sessions
     SET revoked_at = ?
     WHERE session_id = ? AND owner_uid = ? AND revoked_at IS NULL`,
    [nowIso, sessionId, ownerUid]
  );
  return res.changes > 0;
}

export async function revokeOtherUserSessions(
  ownerUid: string,
  keepSessionId: string
): Promise<number> {
  const nowIso = new Date().toISOString();
  const res = await executeD1(
    `UPDATE user_sessions
     SET revoked_at = ?
     WHERE owner_uid = ? AND session_id != ? AND revoked_at IS NULL`,
    [nowIso, ownerUid, keepSessionId]
  );
  return res.changes;
}

// Express middleware enforcing server-side identity resolution + non-revoked session check
export interface AuthenticatedRequest extends Request {
  authUser?: AppUserIdentity;
  authSessionId?: string | null;
}

export async function requireAuthenticatedUser(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
  const resolved = await resolveRequestSession(req);
  if (resolved.status !== 'ok') {
    if (resolved.status === 'revoked') {
      return res.status(401).json({
        success: false,
        code: 'session_revoked',
        error: 'Your session has expired or been revoked. Please sign in again.',
      });
    }
    return res.status(401).json({
      success: false,
      code: 'auth_required',
      error: 'Authentication required. Please sign in with Google.',
    });
  }

  // If client also passes X-Session-Id, ensure it matches the verified session
  const headerSessionId =
    typeof req.headers['x-session-id'] === 'string' ? req.headers['x-session-id'].trim() : '';
  if (headerSessionId && headerSessionId !== resolved.data.sessionId) {
    const extraCheck = await validateSessionIfPresent(req, resolved.data.user.uid);
    if (!extraCheck.valid) {
      return res.status(401).json({
        success: false,
        code: 'session_revoked',
        error: 'This session has been revoked or expired. Please sign in again.',
      });
    }
  }

  req.authUser = resolved.data.user;
  req.authSessionId = resolved.data.sessionId;
  return next();
}
