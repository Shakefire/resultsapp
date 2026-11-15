// backend/tests/infrastructure.test.ts
import { describe, it, expect, vi } from 'vitest';
import { app } from '../src/app';
import type { Env } from '../src/types/env';

// Mock Worker Environment Bindings
function createMockEnv(): Env {
  return {
    DB: {
      prepare: vi.fn().mockReturnValue({
        bind: vi.fn().mockReturnThis(),
        first: vi.fn().mockResolvedValue({ 1: 1 }),
        all: vi.fn().mockResolvedValue({ results: [{ 1: 1 }] }),
        run: vi.fn().mockResolvedValue({ success: true, meta: { duration: 1 } }),
      }),
      batch: vi.fn().mockResolvedValue([]),
      exec: vi.fn().mockResolvedValue({ count: 1, duration: 1 }),
      dump: vi.fn().mockResolvedValue(new ArrayBuffer(0)),
    } as unknown as D1Database,

    EVIDENCE: {
      get: vi.fn().mockResolvedValue(null),
      put: vi.fn().mockResolvedValue({}),
      delete: vi.fn().mockResolvedValue(undefined),
      list: vi.fn().mockResolvedValue({ objects: [] }),
    } as unknown as R2Bucket,

    SESSIONS: {
      get: vi.fn().mockResolvedValue(null),
      put: vi.fn().mockResolvedValue(undefined),
      delete: vi.fn().mockResolvedValue(undefined),
    } as unknown as KVNamespace,

    COLLATION_ALERTS_QUEUE: {
      send: vi.fn().mockResolvedValue(undefined),
      sendBatch: vi.fn().mockResolvedValue(undefined),
    } as unknown as Queue<any>,

    COLLATION_DLQ: {
      send: vi.fn().mockResolvedValue(undefined),
      sendBatch: vi.fn().mockResolvedValue(undefined),
    } as unknown as Queue<any>,

    ENVIRONMENT: 'test',
    APP_NAME: 'Smart Electoral Results V2 Test',
    API_VERSION: 'v2',
  };
}

describe('Infrastructure & Health Check Endpoints', () => {
  it('GET /api/v2/health returns healthy status and service checks', async () => {
    const env = createMockEnv();
    const req = new Request('http://localhost/api/v2/health');
    const res = await app.fetch(req, env);

    expect(res.status).toBe(200);
    const body: any = await res.json();
    expect(body.status).toBe('healthy');
    expect(body.version).toBe('2.0.0');
    expect(body.services).toBeDefined();
    expect(body.services.d1_database.status).toBe('healthy');
    expect(body.services.r2_evidence_storage.status).toBe('healthy');
    expect(body.services.kv_sessions.status).toBe('healthy');
    expect(body.services.queues.collation_alerts).toBe('healthy');
  });

  it('GET /health alias returns healthy status', async () => {
    const env = createMockEnv();
    const req = new Request('http://localhost/health');
    const res = await app.fetch(req, env);

    expect(res.status).toBe(200);
    const body: any = await res.json();
    expect(body.status).toBe('healthy');
  });

  it('OPTIONS preflight returns permissive CORS headers', async () => {
    const env = createMockEnv();
    const req = new Request('http://localhost/api/v2/health', {
      method: 'OPTIONS',
      headers: {
        'Origin': 'http://localhost:3000',
        'Access-Control-Request-Method': 'POST',
      },
    });
    const res = await app.fetch(req, env);

    expect(res.status).toBe(204);
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe('*');
    expect(res.headers.get('Access-Control-Allow-Methods')).toContain('GET');
    expect(res.headers.get('Access-Control-Allow-Methods')).toContain('POST');
  });

  it('Returns 404 for unknown endpoints', async () => {
    const env = createMockEnv();
    const req = new Request('http://localhost/api/v2/non-existent-endpoint');
    const res = await app.fetch(req, env);

    expect(res.status).toBe(404);
    const body: any = await res.json();
    expect(body.success).toBe(false);
    expect(body.error.code).toBe('NOT_FOUND');
  });
});

describe('Future Phase Boundary Restrictions (Strict 501 Not Implemented)', () => {
  it('GET /api/v2/forensics/disputes returns 501 PHASE_BOUNDARY_RESTRICTION (Phase 8)', async () => {
    const env = createMockEnv();
    const req = new Request('http://localhost/api/v2/forensics/disputes', {
      method: 'GET',
    });
    const res = await app.fetch(req, env);

    expect(res.status).toBe(501);
    const body: any = await res.json();
    expect(body.success).toBe(false);
    expect(body.error.code).toBe('PHASE_BOUNDARY_RESTRICTION');
  });

  it('POST /api/v2/forensics/audit returns 501 PHASE_BOUNDARY_RESTRICTION (Phase 8)', async () => {
    const env = createMockEnv();
    const req = new Request('http://localhost/api/v2/forensics/audit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contestId: 'pres-2027' }),
    });
    const res = await app.fetch(req, env);

    expect(res.status).toBe(501);
    const body: any = await res.json();
    expect(body.success).toBe(false);
    expect(body.error.code).toBe('PHASE_BOUNDARY_RESTRICTION');
  });
});
