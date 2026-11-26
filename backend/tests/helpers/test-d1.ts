// backend/tests/helpers/test-d1.ts
// Test D1 adapter powered by Node 24 native SQLite (DatabaseSync)

import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Env } from '../../src/types/env';

const require = createRequire(import.meta.url);
const { DatabaseSync } = require('node:sqlite');

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const LOCAL_D1_PATH = path.resolve(
  __dirname,
  '../../.wrangler/state/v3/d1/miniflare-D1DatabaseObject/c304af0d0fce531ee02de6a61a79bdbc33f1cbb423ebabe97299ec3da8cd44b9.sqlite'
);

export function createSqliteD1(sqlite: DatabaseSync): D1Database {
  return {
    prepare(query: string) {
      return {
        bind(...params: any[]) {
          // Normalize undefined/boolean params for SQLite
          const normalized = params.map((p) => {
            if (p === undefined) return null;
            if (typeof p === 'boolean') return p ? 1 : 0;
            return p;
          });

          return {
            async first(col?: string) {
              const stmt = sqlite.prepare(query);
              const row = stmt.get(...normalized) as any;
              if (!row) return null;
              if (col) return row[col];
              return row;
            },
            async all() {
              const stmt = sqlite.prepare(query);
              const results = stmt.all(...normalized);
              return {
                results,
                success: true,
                meta: { duration: 1, changes: 0, last_row_id: 0, served_by: 'test' },
              };
            },
            async run() {
              const stmt = sqlite.prepare(query);
              const result = stmt.run(...normalized);
              return {
                success: true,
                meta: {
                  changes: result.changes,
                  last_row_id: Number(result.lastInsertRowid),
                  duration: 1,
                  served_by: 'test',
                },
              };
            },
            async raw() {
              const stmt = sqlite.prepare(query);
              return (stmt.all(...normalized) as any[]).map((r) => Object.values(r));
            },
          };
        },
      };
    },
    async batch(stmts: any[]) {
      sqlite.exec('BEGIN IMMEDIATE TRANSACTION;');
      try {
        const results = [];
        for (const s of stmts) {
          if (typeof s.run === 'function') {
            results.push(await s.run());
          } else {
            results.push(await s.all());
          }
        }
        sqlite.exec('COMMIT;');
        return results;
      } catch (err) {
        try {
          sqlite.exec('ROLLBACK;');
        } catch (_) {}
        throw err;
      }
    },
    async exec(sql: string) {
      sqlite.exec(sql);
      return { count: 1, duration: 1 };
    },
    async dump() {
      return new ArrayBuffer(0);
    },
  } as unknown as D1Database;
}

export function createMemoryR2(): R2Bucket {
  const store = new Map<string, { data: Uint8Array; httpMetadata?: any; customMetadata?: any }>();
  return {
    async put(key: string, value: any, options?: any) {
      let bytes: Uint8Array;
      if (value instanceof Uint8Array) {
        bytes = value;
      } else if (value instanceof ArrayBuffer) {
        bytes = new Uint8Array(value);
      } else if (typeof value === 'string') {
        bytes = new TextEncoder().encode(value);
      } else if (value && typeof value.arrayBuffer === 'function') {
        bytes = new Uint8Array(await value.arrayBuffer());
      } else {
        bytes = new Uint8Array(0);
      }
      store.set(key, { data: bytes, httpMetadata: options?.httpMetadata, customMetadata: options?.customMetadata });
      return {
        key,
        size: bytes.byteLength,
        etag: 'mock-etag',
        httpMetadata: options?.httpMetadata,
      } as any;
    },
    async get(key: string) {
      const item = store.get(key);
      if (!item) return null;
      return {
        key,
        size: item.data.byteLength,
        httpMetadata: item.httpMetadata,
        async arrayBuffer() {
          return item.data.buffer.slice(item.data.byteOffset, item.data.byteOffset + item.data.byteLength);
        },
        async text() {
          return new TextDecoder().decode(item.data);
        },
        body: new ReadableStream({
          start(controller) {
            controller.enqueue(item.data);
            controller.close();
          },
        }),
      } as any;
    },
    async delete(key: string) {
      store.delete(key);
    },
    async list() {
      return { objects: Array.from(store.keys()).map((k) => ({ key: k })) } as any;
    },
  } as unknown as R2Bucket;
}

export function createTestEnv(dbPath = LOCAL_D1_PATH): { env: Env; sqlite: DatabaseSync; kvMap: Map<string, string> } {
  const sqlite = new DatabaseSync(dbPath);
  sqlite.exec('PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 10000;');
  sqlite.exec('CREATE TABLE IF NOT EXISTS rate_limit_coordinators (key TEXT PRIMARY KEY, count INTEGER NOT NULL, window_start INTEGER NOT NULL, expires_at INTEGER NOT NULL);');
  sqlite.exec('DELETE FROM rate_limit_coordinators;');
  const kvMap = new Map<string, string>();

  const kvMock: KVNamespace = {
    get: async (key: string, typeOrOptions?: any) => {
      const raw = kvMap.get(key);
      if (!raw) return null;
      if (typeOrOptions === 'json' || typeOrOptions?.type === 'json') {
        try {
          return JSON.parse(raw);
        } catch {
          return null;
        }
      }
      return raw;
    },
    put: async (key: string, value: string) => {
      kvMap.set(key, value);
    },
    delete: async (key: string) => {
      kvMap.delete(key);
    },
    list: async () => ({
      keys: Array.from(kvMap.keys()).map((name) => ({ name })),
      list_complete: true,
      cursor: '',
    }),
  } as unknown as KVNamespace;

  const env: Env = {
    DB: createSqliteD1(sqlite),
    EVIDENCE: createMemoryR2(),
    SESSIONS: kvMock,
    COLLATION_ALERTS_QUEUE: {
      send: async () => undefined,
      sendBatch: async () => undefined,
    } as unknown as Queue<any>,
    COLLATION_DLQ: {
      send: async () => undefined,
      sendBatch: async () => undefined,
    } as unknown as Queue<any>,
    ENVIRONMENT: 'test',
    APP_NAME: 'Smart Electoral Results V2 Test',
  };

  return { env, sqlite, kvMap };
}
