import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { drizzle } from 'drizzle-orm/d1';
import { authSchema } from '../db/authSchema';
import type { Env } from '../env';
import { ensureUserProfile } from '../services/workspaceService';

export const APP_BRAND_NAME = 'EasyWrite';
export const GOOGLE_OAUTH_SCOPES = ['openid', 'email', 'profile'] as const;

export interface AuthCapabilities {
  appName: string;
  authMode: 'google_only';
  googleOAuthEnabled: boolean;
  emailPasswordEnabled: boolean;
  googleRedirectUri: string;
}

export interface VerifiedAuthUser {
  id: string;
  email: string;
  name: string;
  image: string | null;
  emailVerified: boolean;
}

export interface VerifiedAuthSession {
  id: string;
  userId: string;
  expiresAt: string;
  ipAddress: string | null;
  userAgent: string | null;
}

function normalizeOriginUrl(raw?: string | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return parsed.origin;
  } catch {
    return null;
  }
}

function normalizeBaseUrl(raw?: string | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return `${parsed.origin}${parsed.pathname.replace(/\/+$/, '')}`;
  } catch {
    return null;
  }
}

/**
 * Resolves the canonical application base URL used by Better Auth and Google OAuth redirect_uri.
 * Prioritizes BETTER_AUTH_URL so production URLs are never hardcoded to a specific workers.dev host,
 * and falls back cleanly to APP_URL or the active request origin during local development.
 */
export function resolveRequestBaseUrl(env: Env, request?: Request): string {
  const configuredBetterAuthUrl = normalizeBaseUrl(env.BETTER_AUTH_URL);
  if (configuredBetterAuthUrl) {
    return configuredBetterAuthUrl;
  }

  const configuredAppUrl = normalizeBaseUrl(env.APP_URL);
  if (configuredAppUrl) {
    return configuredAppUrl;
  }

  if (request) {
    const forwardedProto = request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim();
    const forwardedHost = request.headers.get('x-forwarded-host')?.split(',')[0]?.trim();
    if (forwardedProto && forwardedHost) {
      const forwardedOrigin = normalizeOriginUrl(`${forwardedProto}://${forwardedHost}`);
      if (forwardedOrigin) return forwardedOrigin;
    }
    const directOrigin = normalizeOriginUrl(request.url);
    if (directOrigin) return directOrigin;
  }

  return 'http://localhost:3000';
}

/**
 * Computes the complete allowlist of trusted origins from BETTER_AUTH_URL, APP_URL,
 * configurable ALLOWED_ORIGINS / TRUSTED_ORIGINS (comma-separated), and the active request host.
 */
export function getAllowedOrigins(env: Env, request?: Request): string[] {
  const origins = new Set<string>();

  const singleCandidates = [
    env.BETTER_AUTH_URL,
    env.APP_URL,
    resolveRequestBaseUrl(env, request),
  ];

  for (const candidate of singleCandidates) {
    const normalized = normalizeOriginUrl(candidate);
    if (normalized) origins.add(normalized);
  }

  const listCandidates = [env.ALLOWED_ORIGINS, env.TRUSTED_ORIGINS];
  for (const list of listCandidates) {
    if (!list) continue;
    for (const part of list.split(',')) {
      const normalized = normalizeOriginUrl(part);
      if (normalized) origins.add(normalized);
    }
  }

  if (request) {
    const forwardedProto = request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim();
    const forwardedHost = request.headers.get('x-forwarded-host')?.split(',')[0]?.trim();
    if (forwardedProto && forwardedHost) {
      const forwardedOrigin = normalizeOriginUrl(`${forwardedProto}://${forwardedHost}`);
      if (forwardedOrigin) origins.add(forwardedOrigin);
    }
    const directOrigin = normalizeOriginUrl(request.url);
    if (directOrigin) origins.add(directOrigin);
  }

  return Array.from(origins);
}

export function getGoogleRedirectUri(env: Env, request?: Request): string {
  const baseUrl = resolveRequestBaseUrl(env, request);
  return `${baseUrl}/api/auth/callback/google`;
}

export function getAuthCapabilities(env: Env, request?: Request): AuthCapabilities {
  const googleOAuthEnabled = Boolean(
    env.GOOGLE_CLIENT_ID?.trim() && env.GOOGLE_CLIENT_SECRET?.trim()
  );
  return {
    appName: APP_BRAND_NAME,
    authMode: 'google_only',
    googleOAuthEnabled,
    // Deferred for this development phase; schema & architecture remain ready for future enablement
    emailPasswordEnabled: false,
    googleRedirectUri: getGoogleRedirectUri(env, request),
  };
}

export function createAuth(env: Env, request?: Request) {
  const secret = env.BETTER_AUTH_SECRET?.trim();
  if (!secret || secret.length < 16) {
    throw new Error(
      'BETTER_AUTH_SECRET is missing or too short (minimum 16 characters). Configure BETTER_AUTH_SECRET as a Worker secret.'
    );
  }

  const baseURL = resolveRequestBaseUrl(env, request);
  const isHttps = baseURL.startsWith('https://');
  const capabilities = getAuthCapabilities(env, request);
  const db = drizzle(env.DB, { schema: authSchema });

  return betterAuth({
    appName: APP_BRAND_NAME,
    secret,
    baseURL,
    basePath: '/api/auth',
    trustedOrigins: getAllowedOrigins(env, request),
    database: drizzleAdapter(db, {
      provider: 'sqlite',
      schema: authSchema,
    }),
    // Deferred for the current phase: Google Sign-In ONLY.
    // Re-enabling email/password later only requires flipping this block without schema changes.
    emailAndPassword: {
      enabled: false,
    },
    ...(capabilities.googleOAuthEnabled
      ? {
          socialProviders: {
            google: {
              clientId: env.GOOGLE_CLIENT_ID!.trim(),
              clientSecret: env.GOOGLE_CLIENT_SECRET!.trim(),
              // Request ONLY the minimum OpenID Connect scopes for sign-in (no Drive/Gmail/Workspace scopes)
              disableDefaultScope: true,
              scope: [...GOOGLE_OAUTH_SCOPES],
              mapProfileToUser: (profile) => ({
                name:
                  profile.name?.trim() ||
                  profile.given_name?.trim() ||
                  profile.email?.split('@')[0] ||
                  'Author',
                email: profile.email,
                image: profile.picture || undefined,
                emailVerified: Boolean(profile.email_verified),
              }),
            },
          },
        }
      : {}),
    databaseHooks: {
      user: {
        create: {
          after: async (user) => {
            try {
              await ensureUserProfile(env.DB, {
                id: user.id,
                email: user.email,
                name: user.name || '',
                image: user.image ?? null,
                emailVerified: Boolean(user.emailVerified),
              });
            } catch (err) {
              console.error('Failed to auto-provision EasyWrite user profile after OAuth:', err);
            }
          },
        },
        update: {
          after: async (user) => {
            try {
              await ensureUserProfile(env.DB, {
                id: user.id,
                email: user.email,
                name: user.name || '',
                image: user.image ?? null,
                emailVerified: Boolean(user.emailVerified),
              });
            } catch (err) {
              console.error('Failed to sync EasyWrite user profile after update:', err);
            }
          },
        },
      },
    },
    session: {
      expiresIn: 60 * 60 * 24 * 7, // 7 days
      updateAge: 60 * 60 * 24, // refresh session expiry daily on active usage
      cookieCache: {
        enabled: false, // Always validate session against D1 so revocations take effect immediately
      },
    },
    advanced: {
      useSecureCookies: isHttps,
      defaultCookieAttributes: {
        httpOnly: true,
        secure: isHttps,
        sameSite: isHttps ? 'none' : 'lax',
        path: '/',
      },
    },
  });
}

export async function getVerifiedSessionFromRequest(
  env: Env,
  request: Request
): Promise<{ user: VerifiedAuthUser; session: VerifiedAuthSession } | null> {
  const auth = createAuth(env, request);
  const result = await auth.api.getSession({
    headers: request.headers,
  });
  if (!result || !result.user || !result.session) {
    return null;
  }

  return {
    user: {
      id: result.user.id,
      email: result.user.email,
      name: result.user.name || '',
      image: result.user.image ?? null,
      emailVerified: Boolean(result.user.emailVerified),
    },
    session: {
      id: result.session.id,
      userId: result.session.userId,
      expiresAt:
        result.session.expiresAt instanceof Date
          ? result.session.expiresAt.toISOString()
          : String(result.session.expiresAt),
      ipAddress: result.session.ipAddress ?? null,
      userAgent: result.session.userAgent ?? null,
    },
  };
}
