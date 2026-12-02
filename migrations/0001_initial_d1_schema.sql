-- easywrite Cloudflare D1 relational schema
-- Apply via Wrangler: npx wrangler d1 execute easywrite-db --remote --file=./migrations/0001_initial_d1_schema.sql
-- Also auto-applied idempotently by server/d1Client.ts on startup.

CREATE TABLE IF NOT EXISTS users (
  uid TEXT PRIMARY KEY,
  email TEXT NOT NULL DEFAULT '',
  display_name TEXT NOT NULL DEFAULT '',
  photo_url TEXT NOT NULL DEFAULT '',
  email_verified INTEGER NOT NULL DEFAULT 0,
  settings_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  last_login_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS projects (
  id TEXT PRIMARY KEY,
  owner_uid TEXT NOT NULL,
  title TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Planning',
  template TEXT NOT NULL DEFAULT 'Novel',
  overall_completeness REAL NOT NULL DEFAULT 0,
  current_word_count INTEGER NOT NULL DEFAULT 0,
  target_word_count INTEGER NOT NULL DEFAULT 80000,
  is_favorite INTEGER NOT NULL DEFAULT 0,
  is_archived INTEGER NOT NULL DEFAULT 0,
  data_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_projects_owner_updated
  ON projects (owner_uid, updated_at DESC);

CREATE TABLE IF NOT EXISTS chapter_snapshots (
  id TEXT PRIMARY KEY,
  owner_uid TEXT NOT NULL,
  project_id TEXT NOT NULL,
  chapter_id TEXT NOT NULL,
  chapter_number INTEGER NOT NULL DEFAULT 1,
  title TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL DEFAULT 'manual',
  label TEXT,
  word_count INTEGER NOT NULL DEFAULT 0,
  data_json TEXT NOT NULL,
  saved_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_snapshots_owner_chapter
  ON chapter_snapshots (owner_uid, project_id, chapter_id, saved_at DESC);

CREATE TABLE IF NOT EXISTS activities (
  id TEXT PRIMARY KEY,
  owner_uid TEXT NOT NULL,
  project_id TEXT NOT NULL DEFAULT '',
  timestamp TEXT NOT NULL,
  data_json TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_activities_owner_ts
  ON activities (owner_uid, timestamp DESC);

CREATE TABLE IF NOT EXISTS user_sessions (
  session_id TEXT PRIMARY KEY,
  owner_uid TEXT NOT NULL,
  device_label TEXT NOT NULL DEFAULT 'Unknown device',
  device_hash TEXT NOT NULL DEFAULT '',
  ip_hash TEXT NOT NULL DEFAULT '',
  ip_masked TEXT NOT NULL DEFAULT '',
  risk_level TEXT NOT NULL DEFAULT 'low',
  risk_reasons_json TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL,
  last_seen_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  revoked_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_sessions_owner_created
  ON user_sessions (owner_uid, created_at DESC);

CREATE TABLE IF NOT EXISTS security_audit_logs (
  id TEXT PRIMARY KEY,
  owner_uid TEXT NOT NULL,
  event_type TEXT NOT NULL,
  risk_level TEXT NOT NULL DEFAULT 'low',
  device_label TEXT NOT NULL DEFAULT '',
  ip_masked TEXT NOT NULL DEFAULT '',
  details_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_audit_owner_created
  ON security_audit_logs (owner_uid, created_at DESC);

CREATE TABLE IF NOT EXISTS image_assets (
  id TEXT PRIMARY KEY,
  owner_uid TEXT NOT NULL,
  storage_provider TEXT NOT NULL DEFAULT 'imagekit',
  url TEXT NOT NULL,
  filename TEXT NOT NULL DEFAULT '',
  mime_type TEXT NOT NULL DEFAULT '',
  size_bytes INTEGER NOT NULL DEFAULT 0,
  entity_type TEXT NOT NULL DEFAULT '',
  entity_id TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_images_owner
  ON image_assets (owner_uid, created_at DESC);
