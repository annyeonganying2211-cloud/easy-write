import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'path';
import crypto from 'crypto';
import { defaultUserSettings } from '../src/utils/seedData.js';
import type { Project, Activity, UserSettings, ChapterSnapshot } from '../src/types/index.js';
import { recalculateProjectProgress } from '../src/utils/completeness.js';
import { parseAutomaticInput } from '../src/utils/nlpParser.js';
import {
  buildWorkspaceBackupPayload,
  mapImageMetadataToBackupAsset,
  parseAndValidateWorkspaceBackup,
  type WorkspaceBackupImageAsset,
} from '../src/utils/backup.js';
import {
  ensureD1Schema,
  executeD1,
  getDatabaseProviderInfo,
  queryD1,
  queryOneD1,
} from './d1Client.js';
import {
  type AppUserIdentity,
  type AuthenticatedRequest,
  createOrRefreshUserSession,
  createRateLimiter,
  extractClientIp,
  isValidEntityId,
  listActiveUserSessions,
  listRecentSecurityAuditLogs,
  maskIpAddress,
  parseDeviceLabel,
  recordSecurityAuditEvent,
  requireAuthenticatedUser,
  revokeOtherUserSessions,
  revokeUserSession,
  sameOriginGuardMiddleware,
  securityHeadersMiddleware,
} from './security.js';
import {
  buildGoogleAuthorizationUrl,
  clearSessionCookie,
  exchangeGoogleCodeForVerifiedAccount,
  getGoogleOAuthConfig,
  getGoogleRedirectUri,
  setSessionCookie,
  signSessionToken,
  verifyAndConsumeOAuthState,
} from './oauth.js';

// ImageKit.io configuration (private key strictly from server-side process.env)
const IMAGEKIT_UPLOAD_API = 'https://upload.imagekit.io/api/v1/files/upload';
const IMAGEKIT_FILES_API = 'https://api.imagekit.io/v1/files';

function getImageKitConfig() {
  const configuredUrlEndpoint = (process.env.IMAGEKIT_URL_ENDPOINT || '')
    .trim()
    .replace(/\/+$/, '');
  const urlEndpoint = configuredUrlEndpoint || 'https://ik.imagekit.io/easywrite';
  const publicKey = (
    process.env.IMAGEKIT_PUBLIC_KEY || 'public_qStKm22RtawLmQJn0z9NU4DskEY='
  ).trim();
  const privateKey = (process.env.IMAGEKIT_PRIVATE_KEY || '').trim();
  return { urlEndpoint, configuredUrlEndpoint, publicKey, privateKey };
}

export function isSafePublicHttpsUrl(rawUrl: string): boolean {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    const host = parsed.hostname.toLowerCase();
    if (!host || !host.includes('.')) return false;
    if (
      host === 'localhost' ||
      host.endsWith('.localhost') ||
      host.endsWith('.local') ||
      host.endsWith('.internal')
    ) {
      return false;
    }
    // Reject raw IPv4 and IPv6 literals to block loopback/private/metadata addresses
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(':')) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function safeUrlSummary(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    return `${parsed.origin}${parsed.pathname}`;
  } catch {
    return '(invalid-url)';
  }
}

export function buildImageKitEndpointUrl(urlEndpoint: string, filePath: string): string | null {
  if (!isSafePublicHttpsUrl(urlEndpoint)) return null;
  if (!filePath || typeof filePath !== 'string' || !filePath.trim()) return null;
  const cleanEndpoint = urlEndpoint.trim().replace(/\/+$/, '');
  const normalizedPath = `/${filePath.trim().replace(/^\/+/, '')}`;
  const candidate = `${cleanEndpoint}${normalizedPath}`;
  return isSafePublicHttpsUrl(candidate) ? candidate : null;
}

export interface DeliveryProbeResult {
  ok: boolean;
  status: number;
  contentType: string;
  ikError: string;
  timedOut: boolean;
}

export async function probeImageDeliveryUrl(
  url: string,
  timeoutMs = 2500
): Promise<DeliveryProbeResult> {
  if (!isSafePublicHttpsUrl(url)) {
    return { ok: false, status: 0, contentType: '', ikError: 'invalid_url', timedOut: false };
  }

  const attemptProbe = async (method: 'HEAD' | 'GET'): Promise<DeliveryProbeResult> => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(url, {
        method,
        headers: method === 'GET' ? { Range: 'bytes=0-0' } : undefined,
        redirect: 'error',
        signal: controller.signal,
      });
      const contentType = (response.headers.get('content-type') || '').toLowerCase();
      const ikError = (response.headers.get('ik-error') || '').trim();
      const isImageContent = contentType.startsWith('image/');
      const ok = (response.status === 200 || response.status === 206) && isImageContent;
      if (method === 'GET' && response.body) {
        try {
          await response.body.cancel();
        } catch {
          // ignore body cancel error
        }
      }
      return { ok, status: response.status, contentType, ikError, timedOut: false };
    } catch (err: any) {
      const timedOut = err?.name === 'AbortError' || err?.name === 'TimeoutError';
      return {
        ok: false,
        status: 0,
        contentType: '',
        ikError: timedOut ? 'timeout' : String(err?.message || 'network_error').slice(0, 120),
        timedOut,
      };
    } finally {
      clearTimeout(timer);
    }
  };

  let result = await attemptProbe('HEAD');
  if (result.status === 405 || result.status === 501) {
    result = await attemptProbe('GET');
  }
  if (result.status === 404) {
    // Allow brief CDN edge propagation right after upload
    await new Promise((resolve) => setTimeout(resolve, 250));
    result = await attemptProbe('HEAD');
    if (result.status === 405 || result.status === 501) {
      result = await attemptProbe('GET');
    }
  }
  return result;
}

export async function resolveVerifiedImageKitDeliveryUrl(params: {
  returnedUrl: string;
  filePath?: string;
  configuredUrlEndpoint?: string;
  probeFn?: (url: string) => Promise<DeliveryProbeResult>;
}): Promise<{
  ok: boolean;
  deliveryUrl: string;
  source:
    | 'imagekit_url'
    | 'imagekit_url_unverified_timeout'
    | 'configured_endpoint'
    | 'imagekit_url_fallback'
    | 'imagekit_url_failed'
    | 'both_failed';
  probe: DeliveryProbeResult;
  endpointProbe?: DeliveryProbeResult;
}> {
  const probeFn = params.probeFn || probeImageDeliveryUrl;
  const returnedUrl = params.returnedUrl.trim();
  const endpointCandidate =
    params.configuredUrlEndpoint && params.filePath
      ? buildImageKitEndpointUrl(params.configuredUrlEndpoint, params.filePath)
      : null;

  const normalizedReturned = returnedUrl.replace(/\/+$/, '');
  const normalizedCandidate = endpointCandidate ? endpointCandidate.replace(/\/+$/, '') : '';
  const hasDistinctCandidate = Boolean(
    endpointCandidate && normalizedCandidate !== normalizedReturned
  );

  if (hasDistinctCandidate && endpointCandidate) {
    const endpointProbe = await probeFn(endpointCandidate);
    if (endpointProbe.ok) {
      return {
        ok: true,
        deliveryUrl: endpointCandidate,
        source: 'configured_endpoint',
        probe: endpointProbe,
      };
    }

    const returnedProbe = await probeFn(returnedUrl);
    if (returnedProbe.ok || returnedProbe.timedOut) {
      console.warn('[image-upload] Configured IMAGEKIT_URL_ENDPOINT did not serve image; using ImageKit canonical URL instead.', {
        endpointUrl: safeUrlSummary(endpointCandidate),
        endpointStatus: endpointProbe.status,
        endpointIkError: endpointProbe.ikError,
        canonicalUrl: safeUrlSummary(returnedUrl),
        canonicalStatus: returnedProbe.status,
      });
      return {
        ok: true,
        deliveryUrl: returnedUrl,
        source: 'imagekit_url_fallback',
        probe: returnedProbe,
        endpointProbe,
      };
    }

    return {
      ok: false,
      deliveryUrl: returnedUrl,
      source: 'both_failed',
      probe: returnedProbe,
      endpointProbe,
    };
  }

  const returnedProbe = await probeFn(returnedUrl);
  if (returnedProbe.ok) {
    return {
      ok: true,
      deliveryUrl: returnedUrl,
      source: 'imagekit_url',
      probe: returnedProbe,
    };
  }
  if (returnedProbe.timedOut) {
    return {
      ok: true,
      deliveryUrl: returnedUrl,
      source: 'imagekit_url_unverified_timeout',
      probe: returnedProbe,
    };
  }
  return {
    ok: false,
    deliveryUrl: returnedUrl,
    source: 'imagekit_url_failed',
    probe: returnedProbe,
  };
}

const MAX_ACTIVITIES_PER_USER = 150;
const MAX_SNAPSHOTS_PER_CHAPTER = 30;
const ALLOWED_CLIENT_AUDIT_EVENTS = new Set([
  'backup_json_exported',
  'backup_json_restored',
  'idle_timeout_logout',
]);

function sanitizeImageFilename(rawName: unknown, ext: string): string {
  const fallback = `cover-${Date.now()}.${ext}`;
  if (typeof rawName !== 'string' || !rawName.trim()) return fallback;
  const base = path
    .basename(rawName.trim())
    .replace(/[^a-zA-Z0-9._-]/g, '-')
    .slice(0, 80);
  if (!base) return fallback;
  const withoutExt = base.replace(/\.[^.]+$/, '') || `cover-${Date.now()}`;
  return `${withoutExt}.${ext}`;
}

function getImageKitFolder(entityType: unknown): string {
  if (entityType === 'project_cover') return '/easywrite/covers';
  if (entityType === 'character_illustration') return '/easywrite/characters';
  return '/easywrite/uploads';
}

function normalizeUserSettings(raw: unknown, fallbackName?: string): UserSettings {
  const parsed = raw && typeof raw === 'object' ? (raw as Partial<UserSettings>) : {};
  const proofLang =
    parsed.proofreadingLanguage === 'id' || parsed.proofreadingLanguage === 'en'
      ? parsed.proofreadingLanguage
      : 'auto';
  const ignoredWords = Array.isArray(parsed.proofreadingIgnoredWords)
    ? Array.from(
        new Set(
          parsed.proofreadingIgnoredWords
            .filter((w): w is string => typeof w === 'string')
            .map((w) => w.trim().toLowerCase().slice(0, 64))
            .filter(Boolean)
        )
      ).slice(0, 500)
    : [];

  return {
    ...defaultUserSettings,
    ...parsed,
    authorName: parsed.authorName || fallbackName || defaultUserSettings.authorName,
    penName: parsed.penName || fallbackName || defaultUserSettings.penName,
    dashboardWidgets: {
      ...defaultUserSettings.dashboardWidgets,
      ...(parsed.dashboardWidgets && typeof parsed.dashboardWidgets === 'object'
        ? parsed.dashboardWidgets
        : {}),
    },
    loginDates: Array.isArray(parsed.loginDates)
      ? parsed.loginDates
      : defaultUserSettings.loginDates,
    workingDates: Array.isArray(parsed.workingDates)
      ? parsed.workingDates
      : defaultUserSettings.workingDates,
    autoCapitalizeEnabled:
      typeof parsed.autoCapitalizeEnabled === 'boolean'
        ? parsed.autoCapitalizeEnabled
        : defaultUserSettings.autoCapitalizeEnabled,
    proofreadingEnabled:
      typeof parsed.proofreadingEnabled === 'boolean'
        ? parsed.proofreadingEnabled
        : defaultUserSettings.proofreadingEnabled,
    proofreadingLanguage: proofLang,
    proofreadingIgnoredWords: ignoredWords,
  };
}

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw || typeof raw !== 'string') return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

async function upsertVerifiedUserRow(user: AppUserIdentity): Promise<UserSettings> {
  const nowIso = new Date().toISOString();
  const existing = await queryOneD1<{ uid: string; settings_json: string }>(
    `SELECT uid, settings_json FROM users WHERE uid = ?`,
    [user.uid]
  );

  if (existing) {
    await executeD1(
      `UPDATE users
       SET email = ?, display_name = ?, photo_url = ?, email_verified = ?, last_login_at = ?, updated_at = ?
       WHERE uid = ?`,
      [
        user.email,
        user.displayName,
        user.photoUrl,
        user.emailVerified ? 1 : 0,
        nowIso,
        nowIso,
        user.uid,
      ]
    );
    return normalizeUserSettings(safeJsonParse(existing.settings_json, {}), user.displayName);
  }

  const initialSettings = normalizeUserSettings({}, user.displayName);
  await executeD1(
    `INSERT INTO users
      (uid, email, display_name, photo_url, email_verified, settings_json, created_at, updated_at, last_login_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      user.uid,
      user.email,
      user.displayName,
      user.photoUrl,
      user.emailVerified ? 1 : 0,
      JSON.stringify(initialSettings),
      nowIso,
      nowIso,
      nowIso,
    ]
  );
  return initialSettings;
}

async function ensureUserRow(req: AuthenticatedRequest): Promise<UserSettings> {
  return upsertVerifiedUserRow(req.authUser!);
}

// Express app setup with hardened security defaults
export const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(securityHeadersMiddleware);
app.use(sameOriginGuardMiddleware);
app.use(express.json({ limit: '25mb' }));

const authRateLimiter = createRateLimiter({
  name: 'auth',
  windowMs: 15 * 60 * 1000,
  maxRequests: 40,
});

const uploadRateLimiter = createRateLimiter({
  name: 'upload',
  windowMs: 15 * 60 * 1000,
  maxRequests: 45,
});

const apiRateLimiter = createRateLimiter({
  name: 'api',
  windowMs: 5 * 60 * 1000,
  maxRequests: 350,
});

// ============================================================================
// Health & Status (Zero sensitive info)
// ============================================================================

app.get('/api/health', async (_req: Request, res: Response) => {
  try {
    await ensureD1Schema();
    res.json({
      success: true,
      authMode: 'google_oauth',
      oauthConfigured: getGoogleOAuthConfig().configured,
      database: getDatabaseProviderInfo(),
    });
  } catch (err: any) {
    res.status(503).json({
      success: false,
      authMode: 'google_oauth',
      oauthConfigured: getGoogleOAuthConfig().configured,
      error: err?.message || 'Database health check failed',
      database: getDatabaseProviderInfo(),
    });
  }
});

// ============================================================================
// Multi-User Google OAuth 2.0 / OIDC & Verified Session Endpoints
// ============================================================================

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderOAuthCallbackHtml(params: {
  ok: boolean;
  sessionToken?: string;
  openerOrigin?: string;
  errorMessage?: string;
}): string {
  const payload = params.ok
    ? { type: 'EASYWRITE_OAUTH_SUCCESS', sessionToken: params.sessionToken || '' }
    : { type: 'EASYWRITE_OAUTH_ERROR', error: params.errorMessage || 'Google sign-in failed.' };
  const serializedPayload = JSON.stringify(payload).replace(/</g, '\\u003c');
  const serializedOrigin = JSON.stringify(params.openerOrigin || '*').replace(/</g, '\\u003c');
  const heading = params.ok ? 'Sign-in complete' : 'Sign-in could not be completed';
  const bodyText = params.ok
    ? 'You have signed in to EasyWrite. This window will close automatically.'
    : escapeHtml(params.errorMessage || 'Please close this window and try again.');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>EasyWrite Sign-In</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; background: #fafafa; color: #171717; display: flex; align-items: center; justify-content: center; min-height: 100vh; min-height: 100dvh; margin: 0; padding: 24px; }
    .card { max-width: 380px; width: 100%; background: #fff; border: 1px solid #e5e5e5; border-radius: 12px; padding: 24px; text-align: center; box-shadow: 0 4px 20px rgba(0,0,0,0.05); }
    h1 { font-size: 16px; margin: 0 0 8px; }
    p { font-size: 13px; color: #525252; margin: 0; line-height: 1.5; }
  </style>
</head>
<body>
  <div class="card">
    <h1>${heading}</h1>
    <p>${bodyText}</p>
  </div>
  <script>
    (function () {
      var payload = ${serializedPayload};
      var targetOrigin = ${serializedOrigin};
      try {
        if (window.opener && !window.opener.closed) {
          try {
            window.opener.postMessage(payload, targetOrigin);
          } catch (_e) {
            window.opener.postMessage(payload, '*');
          }
          window.close();
          return;
        }
      } catch (_err) {}
      if (payload.type === 'EASYWRITE_OAUTH_SUCCESS') {
        window.location.replace('/');
      }
    })();
  </script>
</body>
</html>`;
}

app.get('/api/auth/config', (req: Request, res: Response) => {
  const cfg = getGoogleOAuthConfig();
  res.json({
    success: true,
    data: {
      provider: 'google',
      configured: cfg.configured,
      redirectUri: getGoogleRedirectUri(req),
    },
  });
});

app.get('/api/auth/google/url', authRateLimiter, (req: Request, res: Response) => {
  const cfg = getGoogleOAuthConfig();
  if (!cfg.configured) {
    return res.status(503).json({
      success: false,
      code: 'oauth_not_configured',
      error:
        'Google Sign-In is not configured on this server yet. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET.',
      redirectUri: getGoogleRedirectUri(req),
    });
  }

  try {
    const openerOrigin =
      typeof req.query.openerOrigin === 'string' ? req.query.openerOrigin : undefined;
    const { url, redirectUri } = buildGoogleAuthorizationUrl({ req, openerOrigin });
    return res.json({
      success: true,
      data: { url, redirectUri },
    });
  } catch (err: any) {
    console.error('Failed to construct Google OAuth URL:', err);
    return res.status(500).json({
      success: false,
      error: 'Unable to start Google Sign-In.',
    });
  }
});

const handleGoogleOAuthCallback = async (req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.setHeader('Content-Type', 'text/html; charset=utf-8');

  const oauthError = typeof req.query.error === 'string' ? req.query.error : '';
  const code = typeof req.query.code === 'string' ? req.query.code : '';
  const stateParam = typeof req.query.state === 'string' ? req.query.state : '';

  if (oauthError) {
    const message =
      oauthError === 'access_denied'
        ? 'Google Sign-In was cancelled.'
        : `Google Sign-In returned an error: ${oauthError}`;
    return res.status(400).send(renderOAuthCallbackHtml({ ok: false, errorMessage: message }));
  }

  if (!code || !stateParam) {
    return res.status(400).send(
      renderOAuthCallbackHtml({
        ok: false,
        errorMessage: 'Missing authorization code or state parameter.',
      })
    );
  }

  const verifiedState = verifyAndConsumeOAuthState(stateParam);
  if (!verifiedState) {
    return res.status(400).send(
      renderOAuthCallbackHtml({
        ok: false,
        errorMessage: 'Sign-in request expired or was already used. Please try again.',
      })
    );
  }

  try {
    const account = await exchangeGoogleCodeForVerifiedAccount({
      code,
      codeVerifier: verifiedState.verifier,
      redirectUri: verifiedState.redirectUri,
    });

    const userIdentity: AppUserIdentity = {
      uid: account.uid,
      email: account.email,
      emailVerified: account.emailVerified,
      displayName: account.displayName,
      photoUrl: account.photoUrl,
      authMode: 'google_oauth',
      authTime: Date.now(),
    };

    await upsertVerifiedUserRow(userIdentity);
    const { session } = await createOrRefreshUserSession({
      user: userIdentity,
      req,
      existingSessionId: null,
    });

    const signedToken = signSessionToken(session.session_id);
    setSessionCookie(req, res, signedToken);

    return res.status(200).send(
      renderOAuthCallbackHtml({
        ok: true,
        sessionToken: signedToken,
        openerOrigin: verifiedState.openerOrigin,
      })
    );
  } catch (err: any) {
    console.error('Google OAuth callback error:', err);
    return res.status(401).send(
      renderOAuthCallbackHtml({
        ok: false,
        openerOrigin: verifiedState.openerOrigin,
        errorMessage: err?.message || 'Unable to verify your Google account. Please try again.',
      })
    );
  }
};

app.get(['/auth/google/callback', '/auth/google/callback/'], authRateLimiter, handleGoogleOAuthCallback);

app.get(
  '/api/auth/me',
  authRateLimiter,
  requireAuthenticatedUser,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      await ensureUserRow(req);
      res.json({
        success: true,
        data: {
          uid: user.uid,
          email: user.email,
          displayName: user.displayName,
          photoURL: user.photoUrl || null,
          emailVerified: user.emailVerified,
          authMode: user.authMode,
        },
      });
    } catch (err: any) {
      console.error('Failed to resolve current identity:', err);
      res.status(500).json({
        success: false,
        error: 'Failed to resolve workspace identity.',
      });
    }
  }
);

app.post(
  '/api/auth/session',
  authRateLimiter,
  requireAuthenticatedUser,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      await ensureUserRow(req);

      const requestedSessionId =
        typeof req.body?.existingSessionId === 'string'
          ? req.body.existingSessionId
          : req.authSessionId || null;

      const { session, risk } = await createOrRefreshUserSession({
        user,
        req,
        existingSessionId: requestedSessionId,
      });

      const signedToken = signSessionToken(session.session_id);
      setSessionCookie(req, res, signedToken);

      const activeSessions = await listActiveUserSessions(user.uid);
      res.json({
        success: true,
        data: {
          sessionId: session.session_id,
          deviceLabel: session.device_label,
          ipMasked: session.ip_masked,
          createdAt: session.created_at,
          expiresAt: session.expires_at,
          emailVerified: user.emailVerified,
          risk,
          activeSessionCount: activeSessions.length,
          database: getDatabaseProviderInfo(),
          user: {
            uid: user.uid,
            email: user.email,
            displayName: user.displayName,
            photoURL: user.photoUrl || null,
            emailVerified: user.emailVerified,
            authMode: user.authMode,
          },
        },
      });
    } catch (err: any) {
      console.error('Session initialization failed:', err);
      res.status(500).json({
        success: false,
        error: 'Failed to initialize secure session.',
      });
    }
  }
);

app.post(
  '/api/auth/logout',
  authRateLimiter,
  requireAuthenticatedUser,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const sessionId =
        (typeof req.body?.sessionId === 'string' && req.body.sessionId) ||
        req.authSessionId ||
        '';
      if (sessionId) {
        await revokeUserSession(user.uid, sessionId);
      }
      await recordSecurityAuditEvent({
        ownerUid: user.uid,
        eventType: req.body?.reason === 'idle_timeout' ? 'idle_timeout_logout' : 'logout',
        riskLevel: 'low',
        deviceLabel: parseDeviceLabel(req.headers['user-agent']),
        ipMasked: maskIpAddress(extractClientIp(req)),
      });
      clearSessionCookie(req, res);
      res.json({ success: true });
    } catch (err: any) {
      console.error('Logout error:', err);
      clearSessionCookie(req, res);
      res.status(500).json({ success: false, error: 'Failed to close session.' });
    }
  }
);

app.get(
  '/api/security/overview',
  apiRateLimiter,
  requireAuthenticatedUser,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const [sessions, auditLogs] = await Promise.all([
        listActiveUserSessions(user.uid),
        listRecentSecurityAuditLogs(user.uid),
      ]);

      res.json({
        success: true,
        data: {
          currentSessionId: req.authSessionId || null,
          emailVerified: user.emailVerified,
          database: getDatabaseProviderInfo(),
          sessions: sessions.map((s) => ({
            sessionId: s.session_id,
            deviceLabel: s.device_label,
            ipMasked: s.ip_masked,
            riskLevel: s.risk_level,
            riskReasons: safeJsonParse<string[]>(s.risk_reasons_json, []),
            createdAt: s.created_at,
            lastSeenAt: s.last_seen_at,
            expiresAt: s.expires_at,
            isCurrent: s.session_id === req.authSessionId,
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
    } catch (err: any) {
      console.error('Security overview error:', err);
      res.status(500).json({ success: false, error: 'Failed to load security overview.' });
    }
  }
);

app.post(
  '/api/security/sessions/:sessionId/revoke',
  apiRateLimiter,
  requireAuthenticatedUser,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const { sessionId } = req.params;
      if (!isValidEntityId(sessionId)) {
        return res.status(400).json({ success: false, error: 'Invalid session ID.' });
      }
      const revoked = await revokeUserSession(user.uid, sessionId);
      if (revoked) {
        await recordSecurityAuditEvent({
          ownerUid: user.uid,
          eventType: 'session_revoked',
          riskLevel: 'low',
          deviceLabel: parseDeviceLabel(req.headers['user-agent']),
          ipMasked: maskIpAddress(extractClientIp(req)),
          details: { revokedSessionId: sessionId.slice(0, 12) },
        });
      }
      return res.json({ success: true, revoked });
    } catch (err: any) {
      console.error('Revoke session error:', err);
      return res.status(500).json({ success: false, error: 'Failed to revoke session.' });
    }
  }
);

app.post(
  '/api/security/sessions/revoke-others',
  apiRateLimiter,
  requireAuthenticatedUser,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const rawKeepId =
        req.authSessionId ||
        (typeof req.body?.currentSessionId === 'string' ? req.body.currentSessionId.trim() : '');
      const keepId = isValidEntityId(rawKeepId) ? rawKeepId : '';
      const count = keepId
        ? await revokeOtherUserSessions(user.uid, keepId)
        : 0;

      await recordSecurityAuditEvent({
        ownerUid: user.uid,
        eventType: 'sessions_revoked_others',
        riskLevel: 'low',
        deviceLabel: parseDeviceLabel(req.headers['user-agent']),
        ipMasked: maskIpAddress(extractClientIp(req)),
        details: { revokedCount: count },
      });

      return res.json({ success: true, revokedCount: count });
    } catch (err: any) {
      console.error('Revoke other sessions error:', err);
      return res.status(500).json({ success: false, error: 'Failed to revoke other sessions.' });
    }
  }
);

app.post(
  '/api/security/audit',
  apiRateLimiter,
  requireAuthenticatedUser,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const eventType = typeof req.body?.eventType === 'string' ? req.body.eventType.trim() : '';
      if (!ALLOWED_CLIENT_AUDIT_EVENTS.has(eventType)) {
        return res.status(400).json({ success: false, error: 'Unsupported audit event type.' });
      }
      const details =
        req.body?.details && typeof req.body.details === 'object' && !Array.isArray(req.body.details)
          ? (req.body.details as Record<string, unknown>)
          : {};
      await recordSecurityAuditEvent({
        ownerUid: user.uid,
        eventType,
        riskLevel: 'low',
        deviceLabel: parseDeviceLabel(req.headers['user-agent']),
        ipMasked: maskIpAddress(extractClientIp(req)),
        details,
      });
      return res.json({ success: true });
    } catch (err) {
      console.error('Audit log error:', err);
      return res.status(500).json({ success: false, error: 'Failed to record audit event.' });
    }
  }
);

// ============================================================================
// Workspace, Projects, Activities, Snapshots & Settings (Cloudflare D1)
// ============================================================================

app.get(
  '/api/workspace',
  apiRateLimiter,
  requireAuthenticatedUser,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const settings = await ensureUserRow(req);

      const [projectRows, activityRows, snapshotRows, imageRows] = await Promise.all([
        queryD1<{ data_json: string }>(
          `SELECT data_json FROM projects WHERE owner_uid = ? ORDER BY updated_at DESC`,
          [user.uid]
        ),
        queryD1<{ data_json: string }>(
          `SELECT data_json FROM activities WHERE owner_uid = ? ORDER BY timestamp DESC LIMIT ?`,
          [user.uid, MAX_ACTIVITIES_PER_USER]
        ),
        queryD1<{ data_json: string }>(
          `SELECT data_json FROM chapter_snapshots WHERE owner_uid = ? ORDER BY saved_at DESC LIMIT 500`,
          [user.uid]
        ),
        queryD1<{
          id: string;
          storage_provider: string;
          url: string;
          filename: string;
          mime_type: string;
          size_bytes: number;
          entity_type: string;
          entity_id: string;
          created_at: string;
        }>(
          `SELECT id, storage_provider, url, filename, mime_type, size_bytes, entity_type, entity_id, created_at
           FROM image_assets WHERE owner_uid = ? ORDER BY created_at DESC LIMIT 500`,
          [user.uid]
        ),
      ]);

      const projects = projectRows
        .map((r) => safeJsonParse<Project | null>(r.data_json, null))
        .filter((p): p is Project => Boolean(p && p.id));
      const activities = activityRows
        .map((r) => safeJsonParse<Activity | null>(r.data_json, null))
        .filter((a): a is Activity => Boolean(a && a.id));
      const snapshots = snapshotRows
        .map((r) => safeJsonParse<ChapterSnapshot | null>(r.data_json, null))
        .filter((s): s is ChapterSnapshot => Boolean(s && s.id));
      const imageAssets = imageRows
        .map((r) => mapImageMetadataToBackupAsset(r))
        .filter((item): item is WorkspaceBackupImageAsset => Boolean(item));

      return res.json({
        success: true,
        data: {
          projects,
          activities,
          snapshots,
          imageAssets,
          settings,
          database: getDatabaseProviderInfo(),
        },
      });
    } catch (err: any) {
      console.error('Load workspace from D1 failed:', err);
      return res.status(500).json({
        success: false,
        error: 'Failed to load workspace from database.',
      });
    }
  }
);

app.get(
  '/api/workspace/export',
  apiRateLimiter,
  requireAuthenticatedUser,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const settings = await ensureUserRow(req);

      const [projectRows, activityRows, snapshotRows, imageRows] = await Promise.all([
        queryD1<{ data_json: string }>(
          `SELECT data_json FROM projects WHERE owner_uid = ? ORDER BY updated_at DESC`,
          [user.uid]
        ),
        queryD1<{ data_json: string }>(
          `SELECT data_json FROM activities WHERE owner_uid = ? ORDER BY timestamp DESC LIMIT ?`,
          [user.uid, MAX_ACTIVITIES_PER_USER]
        ),
        queryD1<{ data_json: string }>(
          `SELECT data_json FROM chapter_snapshots WHERE owner_uid = ? ORDER BY saved_at DESC LIMIT 500`,
          [user.uid]
        ),
        queryD1<{
          id: string;
          storage_provider: string;
          url: string;
          filename: string;
          mime_type: string;
          size_bytes: number;
          entity_type: string;
          entity_id: string;
          created_at: string;
        }>(
          `SELECT id, storage_provider, url, filename, mime_type, size_bytes, entity_type, entity_id, created_at
           FROM image_assets WHERE owner_uid = ? ORDER BY created_at DESC LIMIT 500`,
          [user.uid]
        ),
      ]);

      const projects = projectRows
        .map((r) => safeJsonParse<Project | null>(r.data_json, null))
        .filter((p): p is Project => Boolean(p && p.id));
      const activities = activityRows
        .map((r) => safeJsonParse<Activity | null>(r.data_json, null))
        .filter((a): a is Activity => Boolean(a && a.id));
      const snapshots = snapshotRows
        .map((r) => safeJsonParse<ChapterSnapshot | null>(r.data_json, null))
        .filter((s): s is ChapterSnapshot => Boolean(s && s.id));
      const imageAssets = imageRows
        .map((r) => mapImageMetadataToBackupAsset(r))
        .filter((item): item is WorkspaceBackupImageAsset => Boolean(item));

      const backup = buildWorkspaceBackupPayload({
        projects,
        activities,
        snapshots,
        settings,
        imageAssets,
      });

      await recordSecurityAuditEvent({
        ownerUid: user.uid,
        eventType: 'backup_json_exported',
        riskLevel: 'low',
        deviceLabel: parseDeviceLabel(req.headers['user-agent']),
        ipMasked: maskIpAddress(extractClientIp(req)),
        details: {
          projectCount: projects.length,
          snapshotCount: snapshots.length,
          imageAssetCount: imageAssets.length,
        },
      });

      return res.json({ success: true, data: backup });
    } catch (err: any) {
      console.error('Export workspace backup D1 error:', err);
      return res.status(500).json({
        success: false,
        error: 'Failed to export workspace backup.',
      });
    }
  }
);

async function upsertProjectForOwner(ownerUid: string, rawProject: Project): Promise<Project> {
  if (!rawProject || typeof rawProject !== 'object') {
    throw new Error('Invalid project payload.');
  }
  const projectId =
    typeof rawProject.id === 'string' && isValidEntityId(rawProject.id)
      ? rawProject.id
      : `proj-${crypto.randomUUID().replace(/-/g, '').slice(0, 14)}`;

  // Verify ownership if project ID already exists
  const existing = await queryOneD1<{ owner_uid: string }>(
    `SELECT owner_uid FROM projects WHERE id = ?`,
    [projectId]
  );
  if (existing && existing.owner_uid !== ownerUid) {
    throw new Error('Permission denied for this project.');
  }

  const nowIso = new Date().toISOString();
  const computed = recalculateProjectProgress({
    ...rawProject,
    id: projectId,
    title: String(rawProject.title || 'Untitled Project').trim().slice(0, 200),
    createdAt: rawProject.createdAt || nowIso,
    updatedAt: nowIso,
  });

  if (existing) {
    await executeD1(
      `UPDATE projects
       SET title = ?, status = ?, template = ?, overall_completeness = ?,
           current_word_count = ?, target_word_count = ?, is_favorite = ?,
           is_archived = ?, data_json = ?, updated_at = ?
       WHERE id = ? AND owner_uid = ?`,
      [
        computed.title,
        computed.status,
        computed.template,
        computed.overallCompleteness,
        computed.currentWordCount,
        computed.targetWordCount,
        computed.isFavorite ? 1 : 0,
        computed.isArchived ? 1 : 0,
        JSON.stringify(computed),
        computed.updatedAt,
        computed.id,
        ownerUid,
      ]
    );
  } else {
    await executeD1(
      `INSERT INTO projects
        (id, owner_uid, title, status, template, overall_completeness, current_word_count, target_word_count, is_favorite, is_archived, data_json, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        computed.id,
        ownerUid,
        computed.title,
        computed.status,
        computed.template,
        computed.overallCompleteness,
        computed.currentWordCount,
        computed.targetWordCount,
        computed.isFavorite ? 1 : 0,
        computed.isArchived ? 1 : 0,
        JSON.stringify(computed),
        computed.createdAt,
        computed.updatedAt,
      ]
    );
  }

  return computed;
}

app.post(
  '/api/projects',
  apiRateLimiter,
  requireAuthenticatedUser,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const saved = await upsertProjectForOwner(req.authUser!.uid, req.body as Project);
      return res.status(201).json({ success: true, data: saved });
    } catch (err: any) {
      const status = err?.message?.includes('Permission denied') ? 403 : 400;
      return res.status(status).json({ success: false, error: err?.message || 'Failed to save project.' });
    }
  }
);

app.put(
  '/api/projects/:id',
  apiRateLimiter,
  requireAuthenticatedUser,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { id } = req.params;
      if (!isValidEntityId(id)) {
        return res.status(400).json({ success: false, error: 'Invalid project ID.' });
      }
      const saved = await upsertProjectForOwner(req.authUser!.uid, {
        ...(req.body as Project),
        id,
      });
      return res.json({ success: true, data: saved });
    } catch (err: any) {
      const status = err?.message?.includes('Permission denied') ? 403 : 400;
      return res.status(status).json({ success: false, error: err?.message || 'Failed to update project.' });
    }
  }
);

app.delete(
  '/api/projects/:id',
  apiRateLimiter,
  requireAuthenticatedUser,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { id } = req.params;
      if (!isValidEntityId(id)) {
        return res.status(400).json({ success: false, error: 'Invalid project ID.' });
      }
      const uid = req.authUser!.uid;
      await executeD1(`DELETE FROM chapter_snapshots WHERE project_id = ? AND owner_uid = ?`, [
        id,
        uid,
      ]);
      await executeD1(`DELETE FROM projects WHERE id = ? AND owner_uid = ?`, [id, uid]);
      return res.json({ success: true });
    } catch (err: any) {
      console.error('Delete project D1 error:', err);
      return res.status(500).json({ success: false, error: 'Failed to delete project.' });
    }
  }
);

app.post(
  '/api/activities',
  apiRateLimiter,
  requireAuthenticatedUser,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const uid = req.authUser!.uid;
      const act = req.body as Activity;
      if (!act || typeof act !== 'object') {
        return res.status(400).json({ success: false, error: 'Invalid activity payload.' });
      }
      const id =
        typeof act.id === 'string' && isValidEntityId(act.id)
          ? act.id
          : `act-${crypto.randomUUID().replace(/-/g, '').slice(0, 14)}`;
      const timestamp = act.timestamp || new Date().toISOString();
      const normalized: Activity = { ...act, id, timestamp };

      const existingAct = await queryOneD1<{ owner_uid: string }>(
        `SELECT owner_uid FROM activities WHERE id = ?`,
        [id]
      );
      if (existingAct && existingAct.owner_uid !== uid) {
        return res.status(403).json({ success: false, error: 'Permission denied for this activity.' });
      }

      if (existingAct) {
        await executeD1(
          `UPDATE activities SET project_id = ?, timestamp = ?, data_json = ? WHERE id = ? AND owner_uid = ?`,
          [String(act.projectId || ''), timestamp, JSON.stringify(normalized), id, uid]
        );
      } else {
        await executeD1(
          `INSERT INTO activities (id, owner_uid, project_id, timestamp, data_json)
           VALUES (?, ?, ?, ?, ?)`,
          [id, uid, String(act.projectId || ''), timestamp, JSON.stringify(normalized)]
        );
      }

      await executeD1(
        `DELETE FROM activities
         WHERE owner_uid = ?
           AND id NOT IN (
             SELECT id FROM activities WHERE owner_uid = ? ORDER BY timestamp DESC LIMIT ?
           )`,
        [uid, uid, MAX_ACTIVITIES_PER_USER]
      );

      return res.status(201).json({ success: true, data: normalized });
    } catch (err: any) {
      console.error('Create activity D1 error:', err);
      return res.status(500).json({ success: false, error: 'Failed to record activity.' });
    }
  }
);

app.delete(
  '/api/activities/:id',
  apiRateLimiter,
  requireAuthenticatedUser,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { id } = req.params;
      if (!isValidEntityId(id)) {
        return res.status(400).json({ success: false, error: 'Invalid activity ID.' });
      }
      await executeD1(`DELETE FROM activities WHERE id = ? AND owner_uid = ?`, [
        id,
        req.authUser!.uid,
      ]);
      return res.json({ success: true });
    } catch (err) {
      console.error('Delete activity D1 error:', err);
      return res.status(500).json({ success: false, error: 'Failed to delete activity.' });
    }
  }
);

app.post(
  '/api/snapshots',
  apiRateLimiter,
  requireAuthenticatedUser,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const uid = req.authUser!.uid;
      const snap = req.body as ChapterSnapshot;
      if (!snap || typeof snap !== 'object' || !snap.projectId || !snap.chapterId) {
        return res.status(400).json({ success: false, error: 'Invalid snapshot payload.' });
      }
      const id =
        typeof snap.id === 'string' && isValidEntityId(snap.id)
          ? snap.id
          : `snap-${crypto.randomUUID().replace(/-/g, '').slice(0, 14)}`;
      const nowIso = new Date().toISOString();
      const normalized: ChapterSnapshot = {
        ...snap,
        id,
        savedAt: snap.savedAt || nowIso,
        createdAt: snap.createdAt || nowIso,
      };

      if (!isValidEntityId(snap.projectId) || !isValidEntityId(snap.chapterId)) {
        return res.status(400).json({ success: false, error: 'Invalid project or chapter ID.' });
      }
      const projectOwner = await queryOneD1<{ owner_uid: string }>(
        `SELECT owner_uid FROM projects WHERE id = ?`,
        [snap.projectId]
      );
      if (projectOwner && projectOwner.owner_uid !== uid) {
        return res.status(403).json({ success: false, error: 'Permission denied for this project.' });
      }

      const existingSnap = await queryOneD1<{ owner_uid: string }>(
        `SELECT owner_uid FROM chapter_snapshots WHERE id = ?`,
        [normalized.id]
      );
      if (existingSnap && existingSnap.owner_uid !== uid) {
        return res.status(403).json({ success: false, error: 'Permission denied for this snapshot.' });
      }

      if (existingSnap) {
        await executeD1(
          `UPDATE chapter_snapshots
           SET project_id = ?, chapter_id = ?, chapter_number = ?, title = ?, source = ?, label = ?, word_count = ?, data_json = ?, saved_at = ?, created_at = ?
           WHERE id = ? AND owner_uid = ?`,
          [
            normalized.projectId,
            normalized.chapterId,
            Number(normalized.chapterNumber) || 1,
            String(normalized.title || '').slice(0, 200),
            normalized.source || 'manual',
            normalized.label ? String(normalized.label).slice(0, 120) : null,
            Number(normalized.wordCount) || 0,
            JSON.stringify(normalized),
            normalized.savedAt,
            normalized.createdAt,
            normalized.id,
            uid,
          ]
        );
      } else {
        await executeD1(
          `INSERT INTO chapter_snapshots
            (id, owner_uid, project_id, chapter_id, chapter_number, title, source, label, word_count, data_json, saved_at, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            normalized.id,
            uid,
            normalized.projectId,
            normalized.chapterId,
            Number(normalized.chapterNumber) || 1,
            String(normalized.title || '').slice(0, 200),
            normalized.source || 'manual',
            normalized.label ? String(normalized.label).slice(0, 120) : null,
            Number(normalized.wordCount) || 0,
            JSON.stringify(normalized),
            normalized.savedAt,
            normalized.createdAt,
          ]
        );
      }

      // Retain latest 30 snapshots per chapter per user
      await executeD1(
        `DELETE FROM chapter_snapshots
         WHERE owner_uid = ? AND project_id = ? AND chapter_id = ?
           AND id NOT IN (
             SELECT id FROM chapter_snapshots
             WHERE owner_uid = ? AND project_id = ? AND chapter_id = ?
             ORDER BY saved_at DESC
             LIMIT ?
           )`,
        [
          uid,
          normalized.projectId,
          normalized.chapterId,
          uid,
          normalized.projectId,
          normalized.chapterId,
          MAX_SNAPSHOTS_PER_CHAPTER,
        ]
      );

      return res.status(201).json({ success: true, data: normalized });
    } catch (err) {
      console.error('Create snapshot D1 error:', err);
      return res.status(500).json({ success: false, error: 'Failed to save chapter snapshot.' });
    }
  }
);

app.delete(
  '/api/snapshots/:id',
  apiRateLimiter,
  requireAuthenticatedUser,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { id } = req.params;
      if (!isValidEntityId(id)) {
        return res.status(400).json({ success: false, error: 'Invalid snapshot ID.' });
      }
      await executeD1(`DELETE FROM chapter_snapshots WHERE id = ? AND owner_uid = ?`, [
        id,
        req.authUser!.uid,
      ]);
      return res.json({ success: true });
    } catch (err) {
      console.error('Delete snapshot D1 error:', err);
      return res.status(500).json({ success: false, error: 'Failed to delete snapshot.' });
    }
  }
);

app.put(
  '/api/settings',
  apiRateLimiter,
  requireAuthenticatedUser,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const existingSettings = await ensureUserRow(req);
      const merged = normalizeUserSettings(
        { ...existingSettings, ...(req.body && typeof req.body === 'object' ? req.body : {}) },
        user.displayName
      );
      const nowIso = new Date().toISOString();
      await executeD1(`UPDATE users SET settings_json = ?, updated_at = ? WHERE uid = ?`, [
        JSON.stringify(merged),
        nowIso,
        user.uid,
      ]);
      return res.json({ success: true, data: merged });
    } catch (err) {
      console.error('Update settings D1 error:', err);
      return res.status(500).json({ success: false, error: 'Failed to save preferences.' });
    }
  }
);

app.post(
  '/api/auto-input/parse',
  apiRateLimiter,
  requireAuthenticatedUser,
  async (req: AuthenticatedRequest, res: Response) => {
    const { input, activeProjectId } = req.body || {};
    if (!input || typeof input !== 'string') {
      return res.status(400).json({ success: false, error: 'Input text is required.' });
    }
    try {
      const rows = await queryD1<{ data_json: string }>(
        `SELECT data_json FROM projects WHERE owner_uid = ? ORDER BY updated_at DESC`,
        [req.authUser!.uid]
      );
      const userProjects = rows
        .map((r) => safeJsonParse<Project | null>(r.data_json, null))
        .filter((p): p is Project => Boolean(p && p.id));
      const result = parseAutomaticInput(input.slice(0, 5000), userProjects, activeProjectId);
      return res.json({ success: true, data: result });
    } catch (err) {
      console.error('Auto-input parse error:', err);
      return res.status(500).json({ success: false, error: 'Failed to parse automatic input.' });
    }
  }
);

app.post(
  '/api/workspace/import',
  apiRateLimiter,
  requireAuthenticatedUser,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const body = req.body || {};
      const parsed = parseAndValidateWorkspaceBackup(body.backup ?? body);
      if (!parsed.ok) {
        return res.status(400).json({
          success: false,
          code: parsed.code,
          error: parsed.error,
          errorId: parsed.errorId,
        });
      }

      const mode: 'merge' | 'replace' = body.mode === 'replace' ? 'replace' : 'merge';
      const conflictStrategy: 'keep_both' | 'skip_existing' | 'overwrite' =
        body.conflictStrategy === 'overwrite'
          ? 'overwrite'
          : body.conflictStrategy === 'skip_existing'
          ? 'skip_existing'
          : 'keep_both';
      const confirmOverwrite = body.confirmOverwrite === true;
      const includeSettings = body.includeSettings !== false;

      await ensureUserRow(req);

      const [existingUserProjects, existingUserSnapshots, existingUserActivities] =
        await Promise.all([
          queryD1<{ id: string }>(`SELECT id FROM projects WHERE owner_uid = ?`, [user.uid]),
          queryD1<{ id: string }>(`SELECT id FROM chapter_snapshots WHERE owner_uid = ?`, [
            user.uid,
          ]),
          queryD1<{ id: string }>(`SELECT id FROM activities WHERE owner_uid = ?`, [user.uid]),
        ]);

      const existingProjectIdSet = new Set(existingUserProjects.map((r) => r.id));
      const overlappingProjectIds = parsed.data.projects
        .map((p) => p.id)
        .filter((id) => existingProjectIdSet.has(id));

      const hasExistingWorkspaceData =
        existingUserProjects.length > 0 ||
        existingUserSnapshots.length > 0 ||
        existingUserActivities.length > 0;

      if (mode === 'replace' && hasExistingWorkspaceData && !confirmOverwrite) {
        return res.status(409).json({
          success: false,
          code: 'confirmation_required',
          error:
            'Replacing your existing workspace requires explicit confirmation (confirmOverwrite: true).',
          existingProjectCount: existingUserProjects.length,
          overlappingProjectIds,
        });
      }

      if (
        mode === 'merge' &&
        conflictStrategy === 'overwrite' &&
        overlappingProjectIds.length > 0 &&
        !confirmOverwrite
      ) {
        return res.status(409).json({
          success: false,
          code: 'confirmation_required',
          error:
            'Overwriting matching projects requires explicit confirmation (confirmOverwrite: true).',
          existingProjectCount: existingUserProjects.length,
          overlappingProjectIds,
        });
      }

      if (mode === 'replace' && confirmOverwrite) {
        await executeD1(`DELETE FROM chapter_snapshots WHERE owner_uid = ?`, [user.uid]);
        await executeD1(`DELETE FROM activities WHERE owner_uid = ?`, [user.uid]);
        await executeD1(`DELETE FROM projects WHERE owner_uid = ?`, [user.uid]);
        existingProjectIdSet.clear();
      }

      const savedProjects: Project[] = [];
      let skippedProjects = 0;
      const projectIdMap = new Map<string, string>();
      const chapterIdMap = new Map<string, string>();

      for (const proj of parsed.data.projects.slice(0, 200)) {
        const candidateId =
          typeof proj.id === 'string' && isValidEntityId(proj.id)
            ? proj.id
            : `proj-${crypto.randomUUID().replace(/-/g, '').slice(0, 14)}`;

        const existsForCurrentUser = existingProjectIdSet.has(candidateId);
        if (mode === 'merge' && existsForCurrentUser && conflictStrategy === 'skip_existing') {
          skippedProjects += 1;
          continue;
        }

        const existingOwner = await queryOneD1<{ owner_uid: string }>(
          `SELECT owner_uid FROM projects WHERE id = ?`,
          [candidateId]
        );

        let finalId = candidateId;
        let remappingDuplicate = false;

        if (existingOwner && existingOwner.owner_uid !== user.uid) {
          finalId = `proj-${user.uid.slice(0, 6)}-${crypto.randomUUID().replace(/-/g, '').slice(0, 10)}`;
          remappingDuplicate = true;
        } else if (
          mode === 'merge' &&
          existsForCurrentUser &&
          conflictStrategy === 'keep_both'
        ) {
          finalId = `proj-${crypto.randomUUID().replace(/-/g, '').slice(0, 14)}`;
          remappingDuplicate = true;
        }

        if (typeof proj.id === 'string') {
          projectIdMap.set(proj.id, finalId);
        }

        const mappedChapters = (proj.chapters || []).map((ch) => {
          const nextChapterId = remappingDuplicate
            ? `ch-${crypto.randomUUID().replace(/-/g, '').slice(0, 14)}`
            : ch.id;
          if (ch.id) {
            chapterIdMap.set(`${proj.id}:${ch.id}`, nextChapterId);
          }
          return {
            ...ch,
            id: nextChapterId,
            projectId: finalId,
          };
        });

        const saved = await upsertProjectForOwner(user.uid, {
          ...proj,
          id: finalId,
          chapters: mappedChapters,
        });
        savedProjects.push(saved);
      }

      let importedSnapshots = 0;
      for (const snap of parsed.data.snapshots.slice(0, 500)) {
        if (!snap?.id || !snap.projectId || !snap.chapterId || !isValidEntityId(snap.id)) continue;
        const mappedProjectId = projectIdMap.get(snap.projectId);
        if (!mappedProjectId) continue;

        const mappedChapterId =
          chapterIdMap.get(`${snap.projectId}:${snap.chapterId}`) || snap.chapterId;

        const existingSnap = await queryOneD1<{ owner_uid: string }>(
          `SELECT owner_uid FROM chapter_snapshots WHERE id = ?`,
          [snap.id]
        );

        const isDuplicateRemap = mappedProjectId !== snap.projectId || mappedChapterId !== snap.chapterId;
        const finalSnapId =
          (existingSnap && existingSnap.owner_uid !== user.uid) || isDuplicateRemap
            ? `snap-${user.uid.slice(0, 6)}-${crypto.randomUUID().replace(/-/g, '').slice(0, 10)}`
            : snap.id;

        const nowIso = new Date().toISOString();
        const normalizedSnap: ChapterSnapshot = {
          ...snap,
          id: finalSnapId,
          projectId: mappedProjectId,
          chapterId: mappedChapterId,
          savedAt: snap.savedAt || nowIso,
          createdAt: snap.createdAt || nowIso,
        };

        if (existingSnap && existingSnap.owner_uid === user.uid && !isDuplicateRemap) {
          if (conflictStrategy === 'skip_existing' && mode === 'merge') continue;
          await executeD1(
            `UPDATE chapter_snapshots
             SET project_id = ?, chapter_id = ?, chapter_number = ?, title = ?, source = ?, label = ?, word_count = ?, data_json = ?, saved_at = ?, created_at = ?
             WHERE id = ? AND owner_uid = ?`,
            [
              normalizedSnap.projectId,
              normalizedSnap.chapterId,
              Number(normalizedSnap.chapterNumber) || 1,
              String(normalizedSnap.title || '').slice(0, 200),
              normalizedSnap.source || 'manual',
              normalizedSnap.label ? String(normalizedSnap.label).slice(0, 120) : null,
              Number(normalizedSnap.wordCount) || 0,
              JSON.stringify(normalizedSnap),
              normalizedSnap.savedAt,
              normalizedSnap.createdAt,
              finalSnapId,
              user.uid,
            ]
          );
        } else {
          await executeD1(
            `INSERT INTO chapter_snapshots
              (id, owner_uid, project_id, chapter_id, chapter_number, title, source, label, word_count, data_json, saved_at, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              finalSnapId,
              user.uid,
              normalizedSnap.projectId,
              normalizedSnap.chapterId,
              Number(normalizedSnap.chapterNumber) || 1,
              String(normalizedSnap.title || '').slice(0, 200),
              normalizedSnap.source || 'manual',
              normalizedSnap.label ? String(normalizedSnap.label).slice(0, 120) : null,
              Number(normalizedSnap.wordCount) || 0,
              JSON.stringify(normalizedSnap),
              normalizedSnap.savedAt,
              normalizedSnap.createdAt,
            ]
          );
        }
        importedSnapshots += 1;
      }

      let importedActivities = 0;
      for (const act of parsed.data.activities.slice(0, MAX_ACTIVITIES_PER_USER)) {
        if (!act?.id || !isValidEntityId(act.id)) continue;
        const mappedProjectId = act.projectId
          ? projectIdMap.get(act.projectId) || ''
          : '';
        if (act.projectId && !mappedProjectId) continue;

        const existingAct = await queryOneD1<{ owner_uid: string }>(
          `SELECT owner_uid FROM activities WHERE id = ?`,
          [act.id]
        );
        const isDuplicateRemap = Boolean(act.projectId && mappedProjectId !== act.projectId);
        const finalActId =
          (existingAct && existingAct.owner_uid !== user.uid) || isDuplicateRemap
            ? `act-${user.uid.slice(0, 6)}-${crypto.randomUUID().replace(/-/g, '').slice(0, 10)}`
            : act.id;
        const normalizedAct: Activity = {
          ...act,
          id: finalActId,
          projectId: mappedProjectId,
          timestamp: act.timestamp || new Date().toISOString(),
        };

        if (existingAct && existingAct.owner_uid === user.uid && !isDuplicateRemap) {
          if (conflictStrategy === 'skip_existing' && mode === 'merge') continue;
          await executeD1(
            `UPDATE activities SET project_id = ?, timestamp = ?, data_json = ? WHERE id = ? AND owner_uid = ?`,
            [
              String(normalizedAct.projectId || ''),
              normalizedAct.timestamp,
              JSON.stringify(normalizedAct),
              finalActId,
              user.uid,
            ]
          );
        } else {
          await executeD1(
            `INSERT INTO activities (id, owner_uid, project_id, timestamp, data_json)
             VALUES (?, ?, ?, ?, ?)`,
            [
              finalActId,
              user.uid,
              String(normalizedAct.projectId || ''),
              normalizedAct.timestamp,
              JSON.stringify(normalizedAct),
            ]
          );
        }
        importedActivities += 1;
      }

      let importedImageAssets = 0;
      for (const asset of parsed.data.imageAssets.slice(0, 500)) {
        if (!asset.id || !isValidEntityId(asset.id) || !isSafePublicHttpsUrl(asset.url)) {
          continue;
        }
        const existingAsset = await queryOneD1<{ owner_uid: string }>(
          `SELECT owner_uid FROM image_assets WHERE id = ?`,
          [asset.id]
        );
        if (existingAsset && existingAsset.owner_uid !== user.uid) {
          continue;
        }
        const mappedEntityId = asset.entityId
          ? projectIdMap.get(asset.entityId) || asset.entityId
          : '';
        if (existingAsset && existingAsset.owner_uid === user.uid) {
          await executeD1(
            `UPDATE image_assets
             SET storage_provider = ?, url = ?, filename = ?, mime_type = ?, size_bytes = ?, entity_type = ?, entity_id = ?
             WHERE id = ? AND owner_uid = ?`,
            [
              asset.storageProvider || 'imagekit',
              asset.url,
              asset.filename || '',
              asset.mimeType || '',
              Math.max(0, Number(asset.sizeBytes) || 0),
              asset.entityType || '',
              mappedEntityId,
              asset.id,
              user.uid,
            ]
          );
        } else {
          await executeD1(
            `INSERT INTO image_assets
              (id, owner_uid, storage_provider, url, filename, mime_type, size_bytes, entity_type, entity_id, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              asset.id,
              user.uid,
              asset.storageProvider || 'imagekit',
              asset.url,
              asset.filename || '',
              asset.mimeType || '',
              Math.max(0, Number(asset.sizeBytes) || 0),
              asset.entityType || '',
              mappedEntityId,
              asset.uploadedAt || new Date().toISOString(),
            ]
          );
        }
        importedImageAssets += 1;
      }

      if (includeSettings && parsed.data.settings && (mode === 'replace' || confirmOverwrite)) {
        const currentSettings = await ensureUserRow(req);
        const mergedSettings = normalizeUserSettings(
          { ...currentSettings, ...parsed.data.settings },
          user.displayName
        );
        await executeD1(`UPDATE users SET settings_json = ?, updated_at = ? WHERE uid = ?`, [
          JSON.stringify(mergedSettings),
          new Date().toISOString(),
          user.uid,
        ]);
      }

      await recordSecurityAuditEvent({
        ownerUid: user.uid,
        eventType: 'backup_json_restored',
        riskLevel: 'low',
        deviceLabel: parseDeviceLabel(req.headers['user-agent']),
        ipMasked: maskIpAddress(extractClientIp(req)),
        details: {
          mode,
          conflictStrategy,
          projectCount: savedProjects.length,
          skippedProjects,
          snapshotCount: importedSnapshots,
          imageAssetCount: importedImageAssets,
        },
      });

      return res.json({
        success: true,
        data: {
          importedProjects: savedProjects.length,
          skippedProjects,
          importedSnapshots,
          importedActivities,
          importedImageAssets,
          summary: parsed.summary,
        },
      });
    } catch (err: any) {
      console.error('Import workspace D1 error:', err);
      return res.status(500).json({ success: false, error: 'Failed to restore workspace backup.' });
    }
  }
);

app.post(
  '/api/workspace/reset',
  apiRateLimiter,
  requireAuthenticatedUser,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const nowIso = new Date().toISOString();
      const resetSettings = normalizeUserSettings(
        {
          ...defaultUserSettings,
          authorName: user.displayName || defaultUserSettings.authorName,
          penName: user.displayName || defaultUserSettings.penName,
          loginDates: [],
          workingDates: [],
          bestLoginStreak: 0,
          bestWorkingStreak: 0,
        },
        user.displayName
      );

      await executeD1(`DELETE FROM chapter_snapshots WHERE owner_uid = ?`, [user.uid]);
      await executeD1(`DELETE FROM activities WHERE owner_uid = ?`, [user.uid]);
      await executeD1(`DELETE FROM projects WHERE owner_uid = ?`, [user.uid]);
      await executeD1(`UPDATE users SET settings_json = ?, updated_at = ? WHERE uid = ?`, [
        JSON.stringify(resetSettings),
        nowIso,
        user.uid,
      ]);

      await recordSecurityAuditEvent({
        ownerUid: user.uid,
        eventType: 'workspace_reset',
        riskLevel: 'medium',
        deviceLabel: parseDeviceLabel(req.headers['user-agent']),
        ipMasked: maskIpAddress(extractClientIp(req)),
      });

      return res.json({ success: true });
    } catch (err: any) {
      console.error('Workspace D1 reset error:', err);
      return res.status(500).json({ success: false, error: 'Failed to reset workspace data.' });
    }
  }
);

// ============================================================================
// Image Storage & Management (ImageKit.io + D1 Ownership Registry)
// ============================================================================

app.get(
  '/api/images/imagekit-auth',
  apiRateLimiter,
  requireAuthenticatedUser,
  async (_req: AuthenticatedRequest, res: Response) => {
    const { privateKey, publicKey, urlEndpoint } = getImageKitConfig();
    if (!privateKey) {
      return res.json({
        success: true,
        configured: false,
        publicKey,
        urlEndpoint,
      });
    }

    const token = crypto.randomUUID();
    const expire = Math.floor(Date.now() / 1000) + 60 * 30;
    const signature = crypto
      .createHmac('sha1', privateKey)
      .update(`${token}${expire}`)
      .digest('hex');

    return res.json({
      success: true,
      configured: true,
      publicKey,
      urlEndpoint,
      token,
      expire,
      signature,
    });
  }
);

app.post(
  '/api/images/upload',
  uploadRateLimiter,
  requireAuthenticatedUser,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const uid = req.authUser!.uid;
      const { filename, dataBase64, entityType, entityId, altText } = req.body || {};

      if (!dataBase64 || typeof dataBase64 !== 'string') {
        return res.status(400).json({ success: false, error: 'Image data is required.' });
      }

      const cleanBase64 = dataBase64
        .trim()
        .replace(/^data:image\/[a-zA-Z0-9.+-]+(?:;[^;,]+)*;base64,/i, '')
        .replace(/\s+/g, '');
      const buffer = Buffer.from(cleanBase64, 'base64');

      const MAX_SIZE_BYTES = 10 * 1024 * 1024;
      if (buffer.length === 0) {
        return res.status(400).json({ success: false, error: 'Image file is empty.' });
      }
      if (buffer.length > MAX_SIZE_BYTES) {
        return res.status(400).json({
          success: false,
          error: 'Image is too large. Please choose an image under 10 MB.',
        });
      }

      let normalizedMime = '';
      let ext = '';
      if (buffer.length >= 4) {
        if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
          normalizedMime = 'image/jpeg';
          ext = 'jpg';
        } else if (
          buffer[0] === 0x89 &&
          buffer[1] === 0x50 &&
          buffer[2] === 0x4e &&
          buffer[3] === 0x47
        ) {
          normalizedMime = 'image/png';
          ext = 'png';
        } else if (
          buffer.length >= 12 &&
          buffer.toString('utf-8', 0, 4) === 'RIFF' &&
          buffer.toString('utf-8', 8, 12) === 'WEBP'
        ) {
          normalizedMime = 'image/webp';
          ext = 'webp';
        }
      }

      if (!ext) {
        return res.status(400).json({
          success: false,
          error: 'Unsupported image format. Please upload JPG, PNG, or WEBP.',
        });
      }

      const safeFileName = sanitizeImageFilename(filename, ext);
      const safeAltText =
        typeof altText === 'string' && altText.trim()
          ? altText.trim().slice(0, 300)
          : safeFileName;

      const {
        privateKey: activePrivateKey,
        configuredUrlEndpoint,
      } = getImageKitConfig();
      if (!activePrivateKey) {
        return res.status(503).json({
          success: false,
          error:
            'ImageKit.io storage is not configured on the server. Please set IMAGEKIT_PRIVATE_KEY in environment secrets.',
        });
      }

      const formData = new FormData();
      const blob = new Blob([buffer], { type: normalizedMime });
      formData.append('file', blob, safeFileName);
      formData.append('fileName', safeFileName);
      formData.append('folder', getImageKitFolder(entityType));
      formData.append('useUniqueFileName', 'true');
      formData.append('isPrivateFile', 'false');
      formData.append(
        'tags',
        entityType === 'project_cover'
          ? 'easywrite,cover'
          : entityType === 'character_illustration'
          ? 'easywrite,character'
          : 'easywrite'
      );

      const authToken = Buffer.from(`${activePrivateKey}:`).toString('base64');
      const ikResponse = await fetch(IMAGEKIT_UPLOAD_API, {
        method: 'POST',
        headers: {
          Authorization: `Basic ${authToken}`,
        },
        body: formData,
      });

      const ikJson = (await ikResponse.json().catch(() => ({}))) as {
        fileId?: string;
        url?: string;
        filePath?: string;
        fileType?: string;
        name?: string;
        size?: number;
        message?: string;
      };

      if (!ikResponse.ok || !ikJson.fileId || !ikJson.url || !isSafePublicHttpsUrl(ikJson.url)) {
        console.error('[image-upload] ImageKit upload rejected:', {
          status: ikResponse.status,
          hasFileId: Boolean(ikJson.fileId),
          hasValidUrl: Boolean(ikJson.url && isSafePublicHttpsUrl(ikJson.url)),
          message: ikJson.message || 'Unknown error',
        });
        return res.status(502).json({
          success: false,
          error: ikJson.message || 'ImageKit upload failed. Please check your ImageKit configuration.',
        });
      }

      if (ikJson.fileType && ikJson.fileType !== 'image') {
        console.error('[image-upload] ImageKit stored non-image fileType:', {
          fileId: ikJson.fileId,
          fileType: ikJson.fileType,
          mimeType: normalizedMime,
        });
        return res.status(502).json({
          success: false,
          error: 'ImageKit did not recognize the uploaded file as a valid image.',
        });
      }

      const resolvedDelivery = await resolveVerifiedImageKitDeliveryUrl({
        returnedUrl: ikJson.url,
        filePath: ikJson.filePath,
        configuredUrlEndpoint,
      });

      console.info('[image-upload] ImageKit upload processed:', {
        entityType: typeof entityType === 'string' ? entityType : '',
        fileId: ikJson.fileId,
        fileType: ikJson.fileType || 'image',
        mimeType: normalizedMime,
        sizeBytes: ikJson.size || buffer.length,
        filePath: ikJson.filePath || '',
        returnedUrl: safeUrlSummary(ikJson.url),
        deliveryUrl: safeUrlSummary(resolvedDelivery.deliveryUrl),
        resolutionSource: resolvedDelivery.source,
        probeOk: resolvedDelivery.ok,
        probeStatus: resolvedDelivery.probe.status,
        probeContentType: resolvedDelivery.probe.contentType,
        probeIkError: resolvedDelivery.probe.ikError,
      });

      if (!resolvedDelivery.ok) {
        const detail = resolvedDelivery.probe.ikError
          ? ` (${resolvedDelivery.probe.ikError})`
          : resolvedDelivery.probe.status
          ? ` (HTTP ${resolvedDelivery.probe.status})`
          : '';
        return res.status(502).json({
          success: false,
          error: `Image uploaded to ImageKit, but its public delivery URL could not be loaded${detail}. Verify your ImageKit URL endpoint and Media Library public access settings.`,
        });
      }

      const deliveryUrl = resolvedDelivery.deliveryUrl;

      const nowIso = new Date().toISOString();
      await executeD1(
        `INSERT OR REPLACE INTO image_assets
          (id, owner_uid, storage_provider, url, filename, mime_type, size_bytes, entity_type, entity_id, created_at)
         VALUES (?, ?, 'imagekit', ?, ?, ?, ?, ?, ?, ?)`,
        [
          ikJson.fileId,
          uid,
          deliveryUrl,
          ikJson.name || safeFileName,
          normalizedMime,
          ikJson.size || buffer.length,
          typeof entityType === 'string' ? entityType.slice(0, 64) : '',
          typeof entityId === 'string' ? entityId.slice(0, 128) : '',
          nowIso,
        ]
      );

      return res.status(201).json({
        success: true,
        storageProvider: 'imagekit',
        image: {
          id: ikJson.fileId,
          url: deliveryUrl,
          filename: ikJson.name || safeFileName,
          mimeType: normalizedMime,
          sizeBytes: ikJson.size || buffer.length,
          uploadedAt: nowIso,
          altText: safeAltText,
          storageProvider: 'imagekit',
        },
      });
    } catch (err: any) {
      console.error('Image upload error:', err);
      return res.status(500).json({ success: false, error: err?.message || 'Failed to process image.' });
    }
  }
);

app.delete(
  '/api/images/:id',
  apiRateLimiter,
  requireAuthenticatedUser,
  async (req: AuthenticatedRequest, res: Response) => {
    const uid = req.authUser!.uid;
    const { id } = req.params;
    if (!isValidEntityId(id)) {
      return res.status(400).json({ success: false, error: 'Invalid image ID.' });
    }

    // Fail-closed ownership check before allowing any ImageKit deletion
    const asset = await queryOneD1<{ owner_uid: string }>(
      `SELECT owner_uid FROM image_assets WHERE id = ?`,
      [id]
    );
    if (asset && asset.owner_uid !== uid) {
      return res.status(403).json({ success: false, error: 'You do not own this image asset.' });
    }
    if (!asset) {
      // Allow deleting legacy pre-D1 image only if it is referenced in one of this user's projects
      const legacyRef = await queryOneD1<{ id: string }>(
        `SELECT id FROM projects WHERE owner_uid = ? AND data_json LIKE ? LIMIT 1`,
        [uid, `%"id":"${id}"%`]
      );
      if (!legacyRef) {
        return res.status(404).json({ success: false, error: 'Image asset not found for this account.' });
      }
    }

    const { privateKey: activePrivateKey } = getImageKitConfig();
    if (activePrivateKey && !id.startsWith('img-')) {
      try {
        const authToken = Buffer.from(`${activePrivateKey}:`).toString('base64');
        const ikDeleteResp = await fetch(`${IMAGEKIT_FILES_API}/${encodeURIComponent(id)}`, {
          method: 'DELETE',
          headers: {
            Authorization: `Basic ${authToken}`,
          },
        });
        if (!ikDeleteResp.ok && ikDeleteResp.status !== 404) {
          console.warn('ImageKit delete returned non-OK status:', ikDeleteResp.status);
        }
      } catch (err) {
        console.warn('Failed to delete image from ImageKit:', err);
      }
    }

    await executeD1(`DELETE FROM image_assets WHERE id = ? AND owner_uid = ?`, [id, uid]);
    return res.json({ success: true });
  }
);

// Clean JSON 404 for unknown API paths (prevents SPA HTML fallback on bad API routes)
app.use('/api', (_req: Request, res: Response) => {
  res.status(404).json({ success: false, error: 'API endpoint not found.' });
});

// Global error safeguard for unhandled Express errors
app.use((err: any, _req: Request, res: Response, _next: express.NextFunction) => {
  console.error('Unhandled Express error:', err);
  if (res.headersSent) return;
  const status =
    typeof err?.status === 'number' && err.status >= 400 && err.status < 600
      ? err.status
      : 500;
  res.status(status).json({
    success: false,
    error: status === 413 ? 'Request payload is too large.' : 'Internal server error.',
  });
});

export default app;
