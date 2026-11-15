// backend/tests/api.test.ts
import { describe, it, expect, vi } from 'vitest';
import { app } from '../src/app';
import type { Env } from '../src/types/env';

describe('Phase 1 Geography & Reference Query APIs', () => {
  function createApiEnv(): Env {
    const mockPreparedStmt = {
      bind: vi.fn().mockReturnThis(),
      raw: vi.fn().mockImplementation(() => {
        // Returns rows as arrays of values
        return Promise.resolve([
          ['FC', 'Federal Capital Territory', 1, '2026-11-15T00:00:00.000Z'],
          ['LA', 'Lagos', 1, '2026-11-15T00:00:00.000Z'],
        ]);
      }),
      all: vi.fn().mockResolvedValue({
        results: [
          { code: 'FC', name: 'Federal Capital Territory', isActive: 1 },
          { code: 'LA', name: 'Lagos', isActive: 1 },
        ],
      }),
      run: vi.fn().mockResolvedValue({ success: true }),
      first: vi.fn().mockResolvedValue(null),
    };

    return {
      DB: {
        prepare: vi.fn().mockReturnValue(mockPreparedStmt),
        batch: vi.fn().mockResolvedValue([]),
        exec: vi.fn().mockResolvedValue({ count: 1, duration: 1 }),
      } as unknown as D1Database,
      EVIDENCE: {} as unknown as R2Bucket,
      SESSIONS: {} as unknown as KVNamespace,
      COLLATION_ALERTS_QUEUE: {} as unknown as Queue<any>,
      COLLATION_DLQ: {} as unknown as Queue<any>,
      ENVIRONMENT: 'test',
      APP_NAME: 'Test',
    };
  }

  it('GET /api/v2/geography/states returns state list', async () => {
    const env = createApiEnv();
    const req = new Request('http://localhost/api/v2/geography/states');
    const res = await app.fetch(req, env);

    expect(res.status).toBe(200);
    const body: any = await res.json();
    expect(body.success).toBe(true);
    expect(Array.isArray(body.data)).toBe(true);
  });

  it('GET /api/v2/geography/states/:stateCode/lgas returns LGAs in state', async () => {
    const env = createApiEnv();
    const req = new Request('http://localhost/api/v2/geography/states/FC/lgas');
    const res = await app.fetch(req, env);

    expect(res.status).toBe(200);
    const body: any = await res.json();
    expect(body.success).toBe(true);
  });

  it('GET /api/v2/parties returns political parties list', async () => {
    const env = createApiEnv();
    const req = new Request('http://localhost/api/v2/parties');
    const res = await app.fetch(req, env);

    expect(res.status).toBe(200);
    const body: any = await res.json();
    expect(body.success).toBe(true);
  });
});
