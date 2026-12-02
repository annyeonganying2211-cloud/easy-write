import type { D1Database, D1PreparedStatement } from '@cloudflare/workers-types';
import type { Env } from '../env';

export type SqlParam = string | number | null;

export interface DatabaseProviderInfo {
  provider: 'cloudflare-d1' | 'local-d1-sqlite';
  configured: boolean;
  databaseIdMasked: string | null;
  bindingMode: 'native-d1-binding' | 'dev-bridge';
}

export interface BatchStatementSpec {
  sql: string;
  params?: SqlParam[];
}

export function getDatabaseProviderInfo(env: Env): DatabaseProviderInfo {
  if (env.APP_DB_PROVIDER) {
    return {
      provider: env.APP_DB_PROVIDER,
      configured: env.APP_DB_PROVIDER === 'cloudflare-d1',
      databaseIdMasked: env.APP_DB_MASKED_ID || null,
      bindingMode: 'dev-bridge',
    };
  }
  return {
    provider: 'cloudflare-d1',
    configured: Boolean(env.DB),
    databaseIdMasked: null,
    bindingMode: 'native-d1-binding',
  };
}

export function isD1QuotaError(err: unknown): boolean {
  const msg = (err instanceof Error ? err.message : String(err || '')).toLowerCase();
  return (
    msg.includes('quota') ||
    msg.includes('exceeded') ||
    msg.includes('limit reached') ||
    msg.includes('storage limit') ||
    msg.includes('too many requests')
  );
}

export async function queryD1<T = Record<string, unknown>>(
  db: D1Database,
  sql: string,
  params: SqlParam[] = []
): Promise<T[]> {
  const stmt = params.length > 0 ? db.prepare(sql).bind(...params) : db.prepare(sql);
  const res = await stmt.all<T>();
  return (res.results || []) as T[];
}

export async function queryOneD1<T = Record<string, unknown>>(
  db: D1Database,
  sql: string,
  params: SqlParam[] = []
): Promise<T | null> {
  const stmt = params.length > 0 ? db.prepare(sql).bind(...params) : db.prepare(sql);
  const row = await stmt.first<T>();
  return row ?? null;
}

export async function executeD1(
  db: D1Database,
  sql: string,
  params: SqlParam[] = []
): Promise<{ changes: number }> {
  const stmt = params.length > 0 ? db.prepare(sql).bind(...params) : db.prepare(sql);
  const res = await stmt.run();
  return { changes: Number(res.meta?.changes ?? 0) };
}

export async function batchD1(
  db: D1Database,
  statements: BatchStatementSpec[]
): Promise<void> {
  if (statements.length === 0) return;
  const prepared: D1PreparedStatement[] = statements.map((s) =>
    s.params && s.params.length > 0 ? db.prepare(s.sql).bind(...s.params) : db.prepare(s.sql)
  );
  await db.batch(prepared);
}

// Lightweight connectivity check used by /api/health — does NOT run schema DDL per request.
// Schema migrations must be applied explicitly via Wrangler (`wrangler d1 migrations apply`).
export async function checkD1Health(db: D1Database): Promise<boolean> {
  const row = await queryOneD1<{ ok: number }>(db, 'SELECT 1 AS ok');
  return row?.ok === 1;
}
