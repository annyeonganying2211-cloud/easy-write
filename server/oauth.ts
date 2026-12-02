import crypto from 'crypto';
import type { Request, Response } from 'express';
import { queryOneD1 } from './d1Client.js';

export const SESSION_COOKIE_NAME = 'easywrite_session';
const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60; // 7 days
const OAUTH_STATE_TTL_MS = 10 * 60 * 1000; // 10 minutes

// Single-use nonce store to prevent OAuth state replay
const usedOAuthNonces = new Map<string, number>();

// Ephemeral fallback secret used only if SESSION_SECRET is not configured
const EPHEMERAL_FALLBACK_SECRET = crypto.randomBytes(32).toString('hex');

function getSessionSigningSecret(): string {
  const explicit = (
    process.env.SESSION_SECRET ||
    process.env.AUTH_SECRET ||
    process.env.SESSION_FINGERPRINT_PEPPER ||
    ''
  ).trim();
  if (explicit.length >= 16) {
    return explicit;
  }
  const derivedSeed = [
    process.env.GOOGLE_CLIENT_SECRET || '',
    process.env.CLOUDFLARE_API_TOKEN || '',
  ]
    .filter(Boolean)
    .join('|');
  if (derivedSeed) {
    return crypto
      .createHash('sha256')
      .update(`easywrite-session-v1:${derivedSeed}`)
      .digest('hex');
  }
  return EPHEMERAL_FALLBACK_SECRET;
}

export function getGoogleOAuthConfig() {
  const clientId = (process.env.GOOGLE_CLIENT_ID || '').trim();
  const clientSecret = (process.env.GOOGLE_CLIENT_SECRET || '').trim();
  return {
    clientId,
    clientSecret,
    configured: Boolean(clientId && clientSecret),
  };
}

function normalizeOriginCandidate(raw: string | undefined): string | null {
  const trimmed = (raw || '').trim().replace(/\/+$/, '');
  if (!trimmed) return null;
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    return new URL(withScheme).origin;
  } catch {
    return null;
  }
}

export function resolvePublicOrigin(req: Request): string {
  // 1. Explicit canonical APP_URL if configured (e.g. AI Studio runtime or custom domain)
  const explicitAppOrigin = normalizeOriginCandidate(process.env.APP_URL);
  if (explicitAppOrigin) {
    return explicitAppOrigin;
  }

  // 2. Proxy/request headers (on Vercel, x-forwarded-host/host automatically reflect
  //    the active production or custom domain without hardcoding temporary URLs)
  const forwardedProto = (req.headers['x-forwarded-proto'] as string | undefined)
    ?.split(',')[0]
    ?.trim();
  const forwardedHost = (req.headers['x-forwarded-host'] as string | undefined)
    ?.split(',')[0]
    ?.trim();
  const headerHost = forwardedHost || req.headers.host || '';
  if (headerHost) {
    const isLocal =
      headerHost.startsWith('localhost') ||
      headerHost.startsWith('127.0.0.1') ||
      headerHost.startsWith('[::1]');
    const proto =
      forwardedProto ||
      (process.env.VERCEL === '1' ? 'https' : req.secure ? 'https' : isLocal ? 'http' : 'https');
    return `${proto}://${headerHost}`;
  }

  // 3. Platform fallback environment variables
  const platformOrigin =
    normalizeOriginCandidate(process.env.VERCEL_PROJECT_PRODUCTION_URL) ||
    normalizeOriginCandidate(process.env.VERCEL_URL) ||
    normalizeOriginCandidate(process.env.RENDER_EXTERNAL_URL);
  if (platformOrigin) {
    return platformOrigin;
  }

  return `http://localhost:${process.env.PORT || 3000}`;
}

export function getGoogleRedirectUri(req: Request): string {
  const explicit = (process.env.GOOGLE_REDIRECT_URI || '').trim();
  if (explicit) return explicit;
  return `${resolvePublicOrigin(req)}/auth/google/callback`;
}

// ============================================================================
// HMAC-Signed Session Token & Cookie Helpers
// Format: v1.<sessionId>.<base64url(hmacSha256(sessionId))>
// ============================================================================

export function signSessionToken(sessionId: string): string {
  const sig = crypto
    .createHmac('sha256', getSessionSigningSecret())
    .update(`sess:${sessionId}`)
    .digest('base64url');
  return `v1.${sessionId}.${sig}`;
}

export function verifySignedSessionToken(rawToken: string): string | null {
  if (!rawToken || typeof rawToken !== 'string') return null;
  const parts = rawToken.trim().split('.');
  if (parts.length !== 3 || parts[0] !== 'v1') return null;

  const sessionId = parts[1];
  const providedSig = parts[2];
  if (!/^[a-zA-Z0-9_\-]{8,128}$/.test(sessionId) || !providedSig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSessionSigningSecret())
    .update(`sess:${sessionId}`)
    .digest('base64url');

  const a = Buffer.from(providedSig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }
  return sessionId;
}

export function parseCookieHeader(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        out[key] = decodeURIComponent(val);
      } catch {
        out[key] = val;
      }
    }
  }
  return out;
}

export function extractSignedSessionToken(req: Request): string | null {
  const cookies = parseCookieHeader(req.headers.cookie);
  if (cookies[SESSION_COOKIE_NAME]) {
    return cookies[SESSION_COOKIE_NAME];
  }

  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.toLowerCase().startsWith('bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token) return token;
  }

  return null;
}

function isVercelRuntime(): boolean {
  return process.env.VERCEL === '1' || Boolean(process.env.VERCEL_ENV);
}

function isHttpsRequest(req: Request): boolean {
  if (isVercelRuntime()) return true;
  const forwardedProto = (req.headers['x-forwarded-proto'] as string | undefined)
    ?.split(',')[0]
    ?.trim();
  if (forwardedProto === 'https') return true;
  if (req.secure) return true;
  const appUrl = (process.env.APP_URL || process.env.RENDER_EXTERNAL_URL || '').trim();
  return appUrl.startsWith('https://');
}

function resolveCookieSameSite(secure: boolean): 'Lax' | 'None' {
  if (!secure) return 'Lax';
  // On Vercel standalone HTTPS deployments, SameSite=Lax + Secure provides strong
  // CSRF protection and works across all browsers (including Safari/Brave).
  // In cross-origin HTTPS preview iframes (e.g. AI Studio), SameSite=None + Secure
  // is required so cookies are sent inside the iframe.
  return isVercelRuntime() ? 'Lax' : 'None';
}

export function setSessionCookie(req: Request, res: Response, signedToken: string): void {
  const secure = isHttpsRequest(req);
  const sameSite = resolveCookieSameSite(secure);
  const attrs = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(signedToken)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${SESSION_TTL_SECONDS}`,
    `SameSite=${sameSite}`,
  ];
  if (secure) attrs.push('Secure');
  res.setHeader('Set-Cookie', attrs.join('; '));
}

export function clearSessionCookie(req: Request, res: Response): void {
  const secure = isHttpsRequest(req);
  const sameSite = resolveCookieSameSite(secure);
  const attrs = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
    `SameSite=${sameSite}`,
  ];
  if (secure) attrs.push('Secure');
  res.setHeader('Set-Cookie', attrs.join('; '));
}

// ============================================================================
// Google OAuth 2.0 + PKCE State Management
// ============================================================================

interface OAuthStatePayload {
  nonce: string;
  verifier: string;
  redirectUri: string;
  openerOrigin: string;
  exp: number;
}

function pruneExpiredNonces(): void {
  const now = Date.now();
  for (const [nonce, exp] of usedOAuthNonces.entries()) {
    if (exp <= now) usedOAuthNonces.delete(nonce);
  }
}

export function buildGoogleAuthorizationUrl(params: {
  req: Request;
  openerOrigin?: string;
}): { url: string; redirectUri: string } {
  const { clientId, configured } = getGoogleOAuthConfig();
  if (!configured) {
    throw new Error('Google OAuth is not configured on the server.');
  }

  const redirectUri = getGoogleRedirectUri(params.req);
  const verifier = crypto.randomBytes(32).toString('base64url');
  const challenge = crypto.createHash('sha256').update(verifier).digest('base64url');
  const nonce = crypto.randomBytes(16).toString('base64url');

  const safeOpenerOrigin = (() => {
    if (!params.openerOrigin) return resolvePublicOrigin(params.req);
    try {
      return new URL(params.openerOrigin).origin;
    } catch {
      return resolvePublicOrigin(params.req);
    }
  })();

  const statePayload: OAuthStatePayload = {
    nonce,
    verifier,
    redirectUri,
    openerOrigin: safeOpenerOrigin,
    exp: Date.now() + OAUTH_STATE_TTL_MS,
  };

  const encoded = Buffer.from(JSON.stringify(statePayload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSigningSecret())
    .update(`oauth-state:${encoded}`)
    .digest('base64url');
  const state = `${encoded}.${sig}`;

  const query = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'openid email profile',
    state,
    code_challenge: challenge,
    code_challenge_method: 'S256',
    prompt: 'select_account',
  });

  return {
    url: `https://accounts.google.com/o/oauth2/v2/auth?${query.toString()}`,
    redirectUri,
  };
}

export function verifyAndConsumeOAuthState(stateParam: string): OAuthStatePayload | null {
  if (!stateParam || typeof stateParam !== 'string') return null;
  const parts = stateParam.split('.');
  if (parts.length !== 2) return null;

  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSessionSigningSecret())
    .update(`oauth-state:${encoded}`)
    .digest('base64url');

  const a = Buffer.from(providedSig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  let payload: OAuthStatePayload;
  try {
    payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as OAuthStatePayload;
  } catch {
    return null;
  }

  if (!payload || !payload.nonce || !payload.verifier || !payload.redirectUri) return null;
  if (typeof payload.exp !== 'number' || payload.exp <= Date.now()) return null;

  pruneExpiredNonces();
  if (usedOAuthNonces.has(payload.nonce)) {
    return null; // Replay attempt
  }
  usedOAuthNonces.set(payload.nonce, payload.exp);
  return payload;
}

// ============================================================================
// Google OAuth Code Exchange & Verified OIDC Profile Resolution
// ============================================================================

export interface VerifiedGoogleAccount {
  sub: string;
  uid: string;
  email: string;
  emailVerified: boolean;
  displayName: string;
  photoUrl: string;
}

export async function exchangeGoogleCodeForVerifiedAccount(params: {
  code: string;
  codeVerifier: string;
  redirectUri: string;
}): Promise<VerifiedGoogleAccount> {
  const { clientId, clientSecret, configured } = getGoogleOAuthConfig();
  if (!configured) {
    throw new Error('Google OAuth credentials are missing on the server.');
  }

  // 1. Exchange authorization code + PKCE verifier for tokens directly with Google
  const tokenResp = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code: params.code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: params.redirectUri,
      grant_type: 'authorization_code',
      code_verifier: params.codeVerifier,
    }).toString(),
    signal: AbortSignal.timeout(12000),
  });

  const tokenData = (await tokenResp.json().catch(() => ({}))) as {
    access_token?: string;
    id_token?: string;
    error?: string;
    error_description?: string;
  };

  if (!tokenResp.ok || !tokenData.id_token) {
    throw new Error(
      tokenData.error_description || tokenData.error || 'Failed to exchange Google OAuth code.'
    );
  }

  // 2. Verify ID token with Google's tokeninfo endpoint (checks signature, aud, iss, exp)
  const infoResp = await fetch(
    `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(tokenData.id_token)}`,
    { signal: AbortSignal.timeout(10000) }
  );

  const claims = (await infoResp.json().catch(() => ({}))) as {
    sub?: string;
    aud?: string;
    iss?: string;
    exp?: string;
    email?: string;
    email_verified?: string | boolean;
    name?: string;
    picture?: string;
  };

  if (!infoResp.ok || !claims.sub) {
    throw new Error('Google ID token verification failed.');
  }

  if (claims.aud !== clientId) {
    throw new Error('Google ID token audience mismatch.');
  }

  if (claims.iss !== 'https://accounts.google.com' && claims.iss !== 'accounts.google.com') {
    throw new Error('Google ID token issuer mismatch.');
  }

  const expSec = Number(claims.exp || 0);
  if (!Number.isFinite(expSec) || expSec * 1000 <= Date.now()) {
    throw new Error('Google ID token has expired.');
  }

  const cleanSub = String(claims.sub).replace(/[^a-zA-Z0-9_\-]/g, '');
  if (cleanSub.length < 6) {
    throw new Error('Invalid Google subject identifier.');
  }

  const email = (claims.email || '').trim().toLowerCase();
  const emailVerified = claims.email_verified === true || claims.email_verified === 'true';
  let displayName = (claims.name || '').trim();
  let photoUrl = (claims.picture || '').trim();

  // Fill displayName/photoUrl from OIDC userinfo if omitted from id_token
  if ((!displayName || !photoUrl) && tokenData.access_token) {
    try {
      const uiResp = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
        signal: AbortSignal.timeout(8000),
      });
      if (uiResp.ok) {
        const ui = (await uiResp.json()) as { name?: string; picture?: string };
        if (!displayName && ui.name) displayName = ui.name.trim();
        if (!photoUrl && ui.picture) photoUrl = ui.picture.trim();
      }
    } catch {
      // Optional enrichment only
    }
  }

  if (!displayName) {
    displayName = email ? email.split('@')[0] : 'EasyWrite Author';
  }

  // 3. Resolve canonical immutable UID:
  //    - Primary UID is `google_<sub_id>` (globally unique per Google account, never derived from email).
  //    - Continuity safeguard: if this verified Google email already owns an existing verified D1 user
  //      row created before this migration (excluding the temporary dev placeholder), preserve that
  //      exact existing `uid` so none of the user's Cloudflare D1 projects are orphaned.
  const canonicalGoogleUid = `google_${cleanSub}`;
  let resolvedUid = canonicalGoogleUid;

  const exactMatch = await queryOneD1<{ uid: string }>(
    `SELECT uid FROM users WHERE uid = ?`,
    [canonicalGoogleUid]
  );

  if (!exactMatch && email && emailVerified) {
    const legacyMatch = await queryOneD1<{ uid: string }>(
      `SELECT uid FROM users
       WHERE LOWER(email) = ? AND email_verified = 1 AND uid != 'easywrite-dev-owner'
       ORDER BY created_at ASC
       LIMIT 1`,
      [email]
    );
    if (legacyMatch?.uid) {
      resolvedUid = legacyMatch.uid;
    }
  }

  return {
    sub: cleanSub,
    uid: resolvedUid,
    email,
    emailVerified,
    displayName,
    photoUrl,
  };
}
