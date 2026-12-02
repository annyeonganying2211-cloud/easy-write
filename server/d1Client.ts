import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const LOCAL_SQLITE_DIR = path.resolve(ROOT_DIR, 'data');
const LOCAL_SQLITE_PATH = path.join(LOCAL_SQLITE_DIR, 'easywrite-d1-local.sqlite');

export type SqlParam = string | number | null;

export interface D1QueryResult<T = Record<string, unknown>> {
  results: T[];
  success: boolean;
  meta?: {
    changes?: number;
    duration?: number;
  };
}

export interface D1ProviderInfo {
  provider: 'cloudflare-d1' | 'local-d1-sqlite';
  configured: boolean;
  databaseIdMasked: string | null;
}

interface SqliteStatementLike {
  all: (...params: SqlParam[]) => unknown[];
  run: (...params: SqlParam[]) => { changes?: number | bigint };
}

interface SqliteDatabaseLike {
  exec: (sql: string) => void;
  prepare: (sql: string) => SqliteStatementLike;
}

const REQUIRED_TABLES = [
  'users',
  'projects',
  'chapter_snapshots',
  'activities',
  'user_sessions',
  'security_audit_logs',
  'image_assets',
] as const;

function isProductionOrVercel(): boolean {
  if (process.env.EASYWRITE_ALLOW_LOCAL_SQLITE === 'true') {
    return false;
  }
  return (
    process.env.VERCEL === '1' ||
    Boolean(process.env.VERCEL_ENV) ||
    process.env.NODE_ENV === 'production'
  );
}

function getCloudflareConfig() {
  const accountId = (
    process.env.CLOUDFLARE_ACCOUNT_ID ||
    process.env.CF_ACCOUNT_ID ||
    ''
  ).trim();
  const databaseId = (
    process.env.CLOUDFLARE_D1_DATABASE_ID ||
    process.env.CF_D1_DATABASE_ID ||
    process.env.D1_DATABASE_ID ||
    ''
  ).trim();
  const apiToken = (
    process.env.CLOUDFLARE_API_TOKEN ||
    process.env.CF_API_TOKEN ||
    ''
  ).trim();

  const missing: string[] = [];
  if (!accountId) missing.push('CLOUDFLARE_ACCOUNT_ID');
  if (!databaseId) missing.push('CLOUDFLARE_D1_DATABASE_ID');
  if (!apiToken) missing.push('CLOUDFLARE_API_TOKEN');

  const configured = missing.length === 0;
  return { accountId, databaseId, apiToken, configured, missing };
}

export function getDatabaseProviderInfo(): D1ProviderInfo {
  const cfg = getCloudflareConfig();
  const masked = cfg.databaseId
    ? `${cfg.databaseId.slice(0, 6)}...${cfg.databaseId.slice(-4)}`
    : null;

  if (cfg.configured) {
    return {
      provider: 'cloudflare-d1',
      configured: true,
      databaseIdMasked: masked,
    };
  }

  // In production / Vercel, never report local SQLite fallback.
  if (isProductionOrVercel()) {
    return {
      provider: 'cloudflare-d1',
      configured: false,
      databaseIdMasked: masked,
    };
  }

  return {
    provider: 'local-d1-sqlite',
    configured: false,
    databaseIdMasked: masked,
  };
}

let localDbInstance: SqliteDatabaseLike | null = null;
let schemaInitialized = false;
let schemaInitPromise: Promise<void> | null = null;

async function getLocalSqlite(): Promise<SqliteDatabaseLike> {
  if (!localDbInstance) {
    // Load node:sqlite dynamically ONLY in local development so Vercel/Node.js
    // production bundles never depend on node:sqlite or local disk storage.
    const sqliteModuleId = 'node:sqlite';
    const sqliteModule = (await import(/* @vite-ignore */ sqliteModuleId)) as {
      DatabaseSync: new (dbPath: string) => SqliteDatabaseLike;
    };
    const dbPath = (process.env.EASYWRITE_SQLITE_PATH || LOCAL_SQLITE_PATH).trim();
    if (dbPath !== ':memory:') {
      const dir = path.dirname(dbPath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
    }
    localDbInstance = new sqliteModule.DatabaseSync(dbPath);
    localDbInstance.exec('PRAGMA journal_mode = WAL;');
    localDbInstance.exec('PRAGMA foreign_keys = ON;');
  }
  return localDbInstance;
}

const SCHEMA_STATEMENTS: string[] = [
  `CREATE TABLE IF NOT EXISTS users (
    uid TEXT PRIMARY KEY,
    email TEXT NOT NULL DEFAULT '',
    display_name TEXT NOT NULL DEFAULT '',
    photo_url TEXT NOT NULL DEFAULT '',
    email_verified INTEGER NOT NULL DEFAULT 0,
    settings_json TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    last_login_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS projects (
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
  )`,
  `CREATE INDEX IF NOT EXISTS idx_projects_owner_updated ON projects (owner_uid, updated_at DESC)`,
  `CREATE TABLE IF NOT EXISTS chapter_snapshots (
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
  )`,
  `CREATE INDEX IF NOT EXISTS idx_snapshots_owner_chapter ON chapter_snapshots (owner_uid, project_id, chapter_id, saved_at DESC)`,
  `CREATE TABLE IF NOT EXISTS activities (
    id TEXT PRIMARY KEY,
    owner_uid TEXT NOT NULL,
    project_id TEXT NOT NULL DEFAULT '',
    timestamp TEXT NOT NULL,
    data_json TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_activities_owner_ts ON activities (owner_uid, timestamp DESC)`,
  `CREATE TABLE IF NOT EXISTS user_sessions (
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
  )`,
  `CREATE INDEX IF NOT EXISTS idx_sessions_owner_created ON user_sessions (owner_uid, created_at DESC)`,
  `CREATE TABLE IF NOT EXISTS security_audit_logs (
    id TEXT PRIMARY KEY,
    owner_uid TEXT NOT NULL,
    event_type TEXT NOT NULL,
    risk_level TEXT NOT NULL DEFAULT 'low',
    device_label TEXT NOT NULL DEFAULT '',
    ip_masked TEXT NOT NULL DEFAULT '',
    details_json TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_audit_owner_created ON security_audit_logs (owner_uid, created_at DESC)`,
  `CREATE TABLE IF NOT EXISTS image_assets (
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
  )`,
  `CREATE INDEX IF NOT EXISTS idx_images_owner ON image_assets (owner_uid, created_at DESC)`,
];

async function executeRawCloudflareD1<T = Record<string, unknown>>(
  sql: string,
  params: SqlParam[] = []
): Promise<D1QueryResult<T>> {
  const { accountId, databaseId, apiToken } = getCloudflareConfig();
  const endpoint = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(
    accountId
  )}/d1/database/${encodeURIComponent(databaseId)}/query`;

  let response: globalThis.Response;
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ sql, params }),
      signal: AbortSignal.timeout(15000),
    });
  } catch (err: any) {
    throw new Error(
      `Unable to reach Cloudflare D1 API: ${err?.message || 'network timeout'}`
    );
  }

  const payload = (await response.json().catch(() => ({}))) as {
    success?: boolean;
    errors?: Array<{ code?: number; message?: string }>;
    result?: Array<{
      results?: T[];
      success?: boolean;
      meta?: { changes?: number; duration?: number };
    }>;
  };

  if (!response.ok || payload.success === false) {
    const errMsg =
      payload.errors?.map((e) => e.message).filter(Boolean).join('; ') ||
      `Cloudflare D1 query failed (${response.status})`;
    throw new Error(errMsg);
  }

  const first = payload.result?.[0];
  return {
    results: (first?.results || []) as T[],
    success: first?.success !== false,
    meta: first?.meta,
  };
}

async function executeRawLocalSqlite<T = Record<string, unknown>>(
  sql: string,
  params: SqlParam[] = []
): Promise<D1QueryResult<T>> {
  const db = await getLocalSqlite();
  const trimmed = sql.trim().toUpperCase();
  const isReader =
    trimmed.startsWith('SELECT') ||
    trimmed.startsWith('PRAGMA') ||
    trimmed.includes('RETURNING');

  const stmt = db.prepare(sql);
  if (isReader) {
    const rows = stmt.all(...params) as T[];
    return { results: rows, success: true };
  }
  const info = stmt.run(...params);
  return {
    results: [],
    success: true,
    meta: { changes: Number(info.changes ?? 0) },
  };
}

async function runStatement<T = Record<string, unknown>>(
  sql: string,
  params: SqlParam[] = []
): Promise<D1QueryResult<T>> {
  const cfg = getCloudflareConfig();
  if (cfg.configured) {
    return executeRawCloudflareD1<T>(sql, params);
  }

  // Fail closed in production / Vercel: NEVER silently fall back to local SQLite.
  if (isProductionOrVercel()) {
    throw new Error(
      `Cloudflare D1 is not configured in production. Missing environment variable(s): ${cfg.missing.join(
        ', '
      )}.`
    );
  }

  return executeRawLocalSqlite<T>(sql, params);
}

export async function ensureD1Schema(): Promise<void> {
  if (schemaInitialized) return;
  if (!schemaInitPromise) {
    schemaInitPromise = (async () => {
      // Fast read-only table check for serverless cold starts:
      // if all existing D1 tables are already present, avoid unnecessary DDL calls
      // and leave existing tables/data completely untouched.
      const placeholders = REQUIRED_TABLES.map(() => '?').join(', ');
      const existing = await runStatement<{ name: string }>(
        `SELECT name FROM sqlite_master WHERE type = 'table' AND name IN (${placeholders})`,
        [...REQUIRED_TABLES]
      );
      const found = new Set(existing.results.map((r) => r.name));
      const allPresent = REQUIRED_TABLES.every((t) => found.has(t));

      if (!allPresent) {
        for (const stmt of SCHEMA_STATEMENTS) {
          await runStatement(stmt, []);
        }
      }
      schemaInitialized = true;
    })().catch((err) => {
      schemaInitPromise = null;
      throw err;
    });
  }
  return schemaInitPromise;
}

export async function queryD1<T = Record<string, unknown>>(
  sql: string,
  params: SqlParam[] = []
): Promise<T[]> {
  await ensureD1Schema();
  const res = await runStatement<T>(sql, params);
  return res.results;
}

export async function queryOneD1<T = Record<string, unknown>>(
  sql: string,
  params: SqlParam[] = []
): Promise<T | null> {
  const rows = await queryD1<T>(sql, params);
  return rows[0] ?? null;
}

export async function executeD1(
  sql: string,
  params: SqlParam[] = []
): Promise<{ changes: number }> {
  await ensureD1Schema();
  const res = await runStatement(sql, params);
  return { changes: res.meta?.changes ?? 0 };
}
