-- EasyWrite Migration 0002: Better Auth Core Schema + Legacy Firebase Account Mapping + Rate Limits
-- Apply locally:  npx wrangler d1 migrations apply easywrite-db --local
-- Apply remotely: npx wrangler d1 migrations apply easywrite-db --remote

-- ============================================================================
-- Official Better Auth Core Tables (SQLite / Cloudflare D1)
-- ============================================================================

CREATE TABLE IF NOT EXISTS "user" (
  "id" TEXT PRIMARY KEY NOT NULL,
  "name" TEXT NOT NULL,
  "email" TEXT NOT NULL UNIQUE,
  "email_verified" INTEGER NOT NULL DEFAULT 0,
  "image" TEXT,
  "created_at" INTEGER NOT NULL,
  "updated_at" INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS "idx_ba_user_email" ON "user" ("email");

CREATE TABLE IF NOT EXISTS "session" (
  "id" TEXT PRIMARY KEY NOT NULL,
  "expires_at" INTEGER NOT NULL,
  "token" TEXT NOT NULL UNIQUE,
  "created_at" INTEGER NOT NULL,
  "updated_at" INTEGER NOT NULL,
  "ip_address" TEXT,
  "user_agent" TEXT,
  "user_id" TEXT NOT NULL REFERENCES "user"("id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "idx_ba_session_user_id" ON "session" ("user_id");
CREATE INDEX IF NOT EXISTS "idx_ba_session_token" ON "session" ("token");

CREATE TABLE IF NOT EXISTS "account" (
  "id" TEXT PRIMARY KEY NOT NULL,
  "account_id" TEXT NOT NULL,
  "provider_id" TEXT NOT NULL,
  "user_id" TEXT NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
  "access_token" TEXT,
  "refresh_token" TEXT,
  "id_token" TEXT,
  "access_token_expires_at" INTEGER,
  "refresh_token_expires_at" INTEGER,
  "scope" TEXT,
  "password" TEXT,
  "created_at" INTEGER NOT NULL,
  "updated_at" INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS "idx_ba_account_user_id" ON "account" ("user_id");

CREATE TABLE IF NOT EXISTS "verification" (
  "id" TEXT PRIMARY KEY NOT NULL,
  "identifier" TEXT NOT NULL,
  "value" TEXT NOT NULL,
  "expires_at" INTEGER NOT NULL,
  "created_at" INTEGER,
  "updated_at" INTEGER
);

CREATE INDEX IF NOT EXISTS "idx_ba_verification_identifier" ON "verification" ("identifier");

-- ============================================================================
-- Legacy Firebase Account Mapping & Migration Audit Table
-- Preserves mapping between legacy Firebase UIDs and new Better Auth user IDs
-- ============================================================================

CREATE TABLE IF NOT EXISTS legacy_account_migrations (
  legacy_firebase_uid TEXT PRIMARY KEY NOT NULL,
  better_auth_user_id TEXT NOT NULL UNIQUE,
  legacy_email TEXT NOT NULL DEFAULT '',
  legacy_display_name TEXT NOT NULL DEFAULT '',
  projects_migrated INTEGER NOT NULL DEFAULT 0,
  snapshots_migrated INTEGER NOT NULL DEFAULT 0,
  activities_migrated INTEGER NOT NULL DEFAULT 0,
  images_migrated INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'completed',
  migrated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_legacy_migrations_email
  ON legacy_account_migrations (legacy_email);

CREATE INDEX IF NOT EXISTS idx_users_email
  ON users (email);

-- ============================================================================
-- Persistent Sliding-Window Rate Limit Table (Sensitive Auth Endpoints)
-- ============================================================================

CREATE TABLE IF NOT EXISTS rate_limit_buckets (
  bucket_key TEXT PRIMARY KEY NOT NULL,
  timestamps_json TEXT NOT NULL DEFAULT '[]',
  updated_at INTEGER NOT NULL
);
