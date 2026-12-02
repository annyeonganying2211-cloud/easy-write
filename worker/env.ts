import type { D1Database, Fetcher } from '@cloudflare/workers-types';

export interface Env {
  DB: D1Database;
  ASSETS?: Fetcher;

  // Better Auth core configuration (Worker secrets / vars)
  BETTER_AUTH_SECRET: string;
  BETTER_AUTH_URL?: string;

  // Comma-separated list of allowed origins for OAuth & CSRF protection
  ALLOWED_ORIGINS?: string;
  TRUSTED_ORIGINS?: string;

  // Google OAuth via Better Auth (minimum OIDC scopes: openid, email, profile)
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;

  // Persistent HMAC fingerprint secret (optional; falls back to key derived from BETTER_AUTH_SECRET)
  FINGERPRINT_SECRET?: string;

  // ImageKit.io media storage (IMAGEKIT_PRIVATE_KEY must be a Worker secret)
  IMAGEKIT_URL_ENDPOINT?: string;
  IMAGEKIT_PUBLIC_KEY?: string;
  IMAGEKIT_PRIVATE_KEY?: string;

  // Optional runtime metadata injected by local dev preview bridge
  APP_DB_PROVIDER?: 'cloudflare-d1' | 'local-d1-sqlite';
  APP_DB_MASKED_ID?: string;
  APP_URL?: string;
}
