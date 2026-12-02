import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
import type { D1Database, D1ExecResult, D1PreparedStatement, D1Result } from '@cloudflare/workers-types';

const require = createRequire(import.meta.url);

export interface DevD1BridgeResult {
  db: D1Database;
  provider: 'cloudflare-d1' | 'local-d1-sqlite';
  maskedId: string;
  applyMigrations: () => Promise<void>;
  close?: () => void;
}

function normalizeSqlParam(value: unknown): string | number | null | Uint8Array {
  if (value === undefined || value === null) return null;
  if (typeof value === 'boolean') return value ? 1 : 0;
  if (value instanceof Date) return value.getTime();
  if (typeof value === 'bigint') return Number(value);
  if (value instanceof Uint8Array) return value;
  if (typeof value === 'string' || typeof value === 'number') return value;
  return String(value);
}

function splitSqlStatements(sqlContent: string): string[] {
  const withoutLineComments = sqlContent
    .split('\n')
    .map((line) => (line.trim().startsWith('--') ? '' : line))
    .join('\n');
  return withoutLineComments
    .split(';')
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

function readMigrationStatements(): string[] {
  const migrationsDir = path.join(process.cwd(), 'migrations');
  if (!fs.existsSync(migrationsDir)) return [];
  const files = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith('.sql'))
    .sort();
  const statements: string[] = [];
  for (const file of files) {
    const content = fs.readFileSync(path.join(migrationsDir, file), 'utf-8');
    statements.push(...splitSqlStatements(content));
  }
  return statements;
}

function makeMeta(overrides?: Partial<D1Result['meta']>) {
  return {
    duration: 0,
    size_after: 0,
    rows_read: 0,
    rows_written: 0,
    last_row_id: 0,
    changed_db: false,
    changes: 0,
    ...overrides,
  };
}

// ============================================================================
// Local SQLite D1-Compatible Emulator (Dev Preview & Automated Tests)
// ============================================================================

export function createLocalSqliteD1Bridge(sqliteFilePath?: string): DevD1BridgeResult {
  const dbPath =
    sqliteFilePath || path.join(process.cwd(), 'data', 'easywrite-d1-local.sqlite');
  if (dbPath !== ':memory:') {
    const dir = path.dirname(dbPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  const { DatabaseSync } = require('node:sqlite') as {
    DatabaseSync: new (filename: string) => {
      exec: (sql: string) => void;
      close: () => void;
      prepare: (sql: string) => {
        all: (...params: unknown[]) => Record<string, unknown>[];
        run: (...params: unknown[]) => { changes?: number; lastInsertRowid?: number };
        columns?: () => Array<{ name: string }>;
      };
    };
  };

  const sqlite = new DatabaseSync(dbPath);
  sqlite.exec('PRAGMA journal_mode = WAL;');
  sqlite.exec('PRAGMA foreign_keys = OFF;');

  const createStatement = (sql: string, boundParams: unknown[] = []): D1PreparedStatement => {
    const normalized = boundParams.map(normalizeSqlParam);

    const stmtObj: any = {
      _sql: sql,
      _params: normalized,
      bind(...values: unknown[]) {
        return createStatement(sql, values);
      },
      async first<T = Record<string, unknown>>(colName?: string): Promise<T | null> {
        const prepared = sqlite.prepare(sql);
        const rows = prepared.all(...normalized);
        if (!rows || rows.length === 0) return null;
        const firstRow = rows[0] as Record<string, unknown>;
        if (colName !== undefined) {
          return (firstRow[colName] ?? null) as T | null;
        }
        return firstRow as T;
      },
      async run<T = Record<string, unknown>>(): Promise<D1Result<T>> {
        const prepared = sqlite.prepare(sql);
        const info = prepared.run(...normalized);
        const changes = Number(info?.changes ?? 0);
        return {
          results: [] as T[],
          success: true,
          meta: makeMeta({
            changes,
            changed_db: changes > 0,
            last_row_id: Number(info?.lastInsertRowid ?? 0),
            rows_written: changes,
          }),
        };
      },
      async all<T = Record<string, unknown>>(): Promise<D1Result<T>> {
        const prepared = sqlite.prepare(sql);
        const trimmed = sql.trim().toUpperCase();
        const returnsRows =
          trimmed.startsWith('SELECT') ||
          trimmed.startsWith('PRAGMA') ||
          trimmed.startsWith('WITH') ||
          trimmed.includes('RETURNING');
        if (returnsRows) {
          const rows = prepared.all(...normalized) as T[];
          return {
            results: rows,
            success: true,
            meta: makeMeta({ rows_read: rows.length }),
          };
        }
        const info = prepared.run(...normalized);
        const changes = Number(info?.changes ?? 0);
        return {
          results: [] as T[],
          success: true,
          meta: makeMeta({ changes, changed_db: changes > 0, rows_written: changes }),
        };
      },
      async raw<T = unknown[]>(options?: { columnNames?: boolean }): Promise<any> {
        const prepared = sqlite.prepare(sql);
        const trimmed = sql.trim().toUpperCase();
        const returnsRows =
          trimmed.startsWith('SELECT') ||
          trimmed.startsWith('PRAGMA') ||
          trimmed.startsWith('WITH') ||
          trimmed.includes('RETURNING');
        if (!returnsRows) {
          prepared.run(...normalized);
          return [];
        }
        const rows = prepared.all(...normalized);
        const cols: string[] =
          typeof prepared.columns === 'function'
            ? prepared.columns().map((c) => c.name)
            : rows.length > 0
            ? Object.keys(rows[0])
            : [];
        const matrix = rows.map((row) => cols.map((col) => row[col]));
        if (options?.columnNames) {
          return [cols, ...matrix];
        }
        return matrix as T[];
      },
    };

    return stmtObj as D1PreparedStatement;
  };

  const db: D1Database = {
    prepare(query: string) {
      return createStatement(query, []);
    },
    async batch<T = unknown>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]> {
      if (statements.length === 0) return [];
      sqlite.exec('BEGIN IMMEDIATE');
      try {
        const results: D1Result<T>[] = [];
        for (const stmt of statements) {
          results.push(await stmt.all<T>());
        }
        sqlite.exec('COMMIT');
        return results;
      } catch (err) {
        try {
          sqlite.exec('ROLLBACK');
        } catch {
          // ignore
        }
        throw err;
      }
    },
    async exec(query: string): Promise<D1ExecResult> {
      const statements = splitSqlStatements(query);
      for (const s of statements) {
        sqlite.exec(s);
      }
      return { count: statements.length, duration: 0 };
    },
    withSession() {
      return db as any;
    },
    async dump(): Promise<ArrayBuffer> {
      return new ArrayBuffer(0);
    },
  };

  return {
    db,
    provider: 'local-d1-sqlite',
    maskedId: sqliteFilePath === ':memory:' ? 'memory-test-d1' : 'local-d1-sqlite',
    applyMigrations: async () => {
      const statements = readMigrationStatements();
      for (const stmt of statements) {
        sqlite.exec(stmt);
      }
    },
    close: () => {
      try {
        sqlite.close();
      } catch {
        // ignore
      }
    },
  };
}

// ============================================================================
// Live Cloudflare D1 Dev Preview Bridge (Used ONLY by AI Studio dev server.ts)
// Production Cloudflare Workers NEVER use this file — they use native env.DB.
// ============================================================================

function createRemoteCloudflareD1PreviewBridge(config: {
  accountId: string;
  databaseId: string;
  apiToken: string;
}): DevD1BridgeResult {
  const maskedId =
    config.databaseId.length > 10
      ? `${config.databaseId.slice(0, 6)}...${config.databaseId.slice(-4)}`
      : config.databaseId;

  const baseUrl = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(
    config.accountId
  )}/d1/database/${encodeURIComponent(config.databaseId)}`;

  async function callD1Query<T = Record<string, unknown>>(
    sql: string,
    params: unknown[]
  ): Promise<D1Result<T>> {
    const resp = await fetch(`${baseUrl}/query`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.apiToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ sql, params }),
      signal: AbortSignal.timeout(20000),
    });

    const json = (await resp.json().catch(() => ({}))) as {
      success?: boolean;
      errors?: Array<{ message?: string }>;
      result?: Array<{ results?: T[]; success?: boolean; meta?: Record<string, unknown> }>;
    };

    if (!resp.ok || !json.success) {
      const msg = json.errors?.[0]?.message || `Cloudflare D1 HTTP ${resp.status}`;
      throw new Error(`Cloudflare D1 error: ${msg}`);
    }

    const first = json.result?.[0];
    return {
      results: (first?.results || []) as T[],
      success: true,
      meta: makeMeta(first?.meta as any),
    };
  }

  async function callD1Raw(
    sql: string,
    params: unknown[],
    includeColumnNames: boolean
  ): Promise<unknown[][]> {
    const resp = await fetch(`${baseUrl}/raw`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.apiToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ sql, params }),
      signal: AbortSignal.timeout(20000),
    });

    const json = (await resp.json().catch(() => ({}))) as {
      success?: boolean;
      errors?: Array<{ message?: string }>;
      result?: Array<{
        results?: { columns?: string[]; rows?: unknown[][] };
        success?: boolean;
      }>;
    };

    if (!resp.ok || !json.success) {
      const msg = json.errors?.[0]?.message || `Cloudflare D1 HTTP ${resp.status}`;
      throw new Error(`Cloudflare D1 raw error: ${msg}`);
    }

    const first = json.result?.[0]?.results;
    const columns = first?.columns || [];
    const rows = first?.rows || [];
    if (includeColumnNames) {
      return [columns, ...rows];
    }
    return rows;
  }

  const createStatement = (sql: string, boundParams: unknown[] = []): D1PreparedStatement => {
    const normalized = boundParams.map(normalizeSqlParam);
    const stmtObj: any = {
      _sql: sql,
      _params: normalized,
      bind(...values: unknown[]) {
        return createStatement(sql, values);
      },
      async first<T = Record<string, unknown>>(colName?: string): Promise<T | null> {
        const res = await callD1Query<Record<string, unknown>>(sql, normalized);
        if (!res.results || res.results.length === 0) return null;
        if (colName !== undefined) {
          return (res.results[0][colName] ?? null) as T | null;
        }
        return res.results[0] as T;
      },
      async run<T = Record<string, unknown>>(): Promise<D1Result<T>> {
        return callD1Query<T>(sql, normalized);
      },
      async all<T = Record<string, unknown>>(): Promise<D1Result<T>> {
        return callD1Query<T>(sql, normalized);
      },
      async raw<T = unknown[]>(options?: { columnNames?: boolean }): Promise<any> {
        return (await callD1Raw(sql, normalized, Boolean(options?.columnNames))) as T[];
      },
    };
    return stmtObj as D1PreparedStatement;
  };

  const db: D1Database = {
    prepare(query: string) {
      return createStatement(query, []);
    },
    async batch<T = unknown>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]> {
      const results: D1Result<T>[] = [];
      for (const stmt of statements) {
        results.push(await stmt.all<T>());
      }
      return results;
    },
    async exec(query: string): Promise<D1ExecResult> {
      const statements = splitSqlStatements(query);
      for (const s of statements) {
        await callD1Query(s, []);
      }
      return { count: statements.length, duration: 0 };
    },
    withSession() {
      return db as any;
    },
    async dump(): Promise<ArrayBuffer> {
      return new ArrayBuffer(0);
    },
  };

  return {
    db,
    provider: 'cloudflare-d1',
    maskedId,
    applyMigrations: async () => {
      const statements = readMigrationStatements();
      for (const stmt of statements) {
        await callD1Query(stmt, []);
      }
    },
  };
}

export function createDevD1BridgeFromEnv(): DevD1BridgeResult {
  const accountId = (process.env.CLOUDFLARE_ACCOUNT_ID || '').trim();
  const databaseId = (process.env.CLOUDFLARE_D1_DATABASE_ID || '').trim();
  const apiToken = (process.env.CLOUDFLARE_API_TOKEN || '').trim();

  if (accountId && databaseId && apiToken) {
    return createRemoteCloudflareD1PreviewBridge({ accountId, databaseId, apiToken });
  }
  return createLocalSqliteD1Bridge();
}
