// backend/src/app.ts
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { logger } from 'hono/logger';
import type { Env } from './types/env';
import { createDb } from './database/client';
import { sql, eq, and } from 'drizzle-orm';
import { states, lgas, wards, pollingUnits } from './database/schema';
import { authRouter } from './features/auth/router';
import { usersRouter } from './features/users/router';
import { rolesRouter } from './features/roles/router';
import { assignmentsRouter } from './features/assignments/router';
import { adminRouter } from './features/admin/router';
import { electionsRouter } from './features/elections/router';
import { contestsRouter } from './features/contests/router';
import { partiesRouter } from './features/parties/router';
import { candidatesRouter } from './features/candidates/router';
import { resultsRouter } from './features/results/router';
import { evidenceRouter } from './features/evidence/router';
import { syncRouter } from './features/sync/router';
import { collationRouter } from './features/collation/router';
import { publicRouter } from './features/public/router';

export const app = new Hono<{ Bindings: Env }>();

// ── Middleware ──────────────────────────────────────────────────────────────
app.use('*', async (c, next) => {
  const requestId = c.req.header('x-request-id') || c.req.header('cf-ray') || crypto.randomUUID();
  c.header('X-Request-Id', requestId);
  await next();
});
app.use('*', logger());
app.use('*', cors({
  origin: '*',
  allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'X-Request-Id'],
  exposeHeaders: ['Content-Length', 'X-Total-Count', 'X-Request-Id'],
  maxAge: 600,
}));

// ── Global Error Handler ───────────────────────────────────────────────────
app.onError((err, c) => {
  const requestId = c.req.header('x-request-id') || c.req.header('cf-ray') || 'unknown';
  console.error(`[Unhandled Error][Request ${requestId}]:`, err);
  return c.json({
    success: false,
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: err.message || 'An unexpected internal error occurred.',
      requestId,
    },
  }, 500);
});

// ── Health Check ───────────────────────────────────────────────────────────
const healthCheckHandler = async (c: any) => {
  const env = c.env as Env;
  const start = performance.now();
  let dbStatus = 'disconnected';
  let dbLatencyMs = -1;

  // Verify D1 Database
  try {
    if (env.DB) {
      const db = createDb(env.DB);
      const dbStart = performance.now();
      await db.run(sql`SELECT 1;`);
      dbLatencyMs = Math.round((performance.now() - dbStart) * 100) / 100;
      dbStatus = 'healthy';
    }
  } catch (err: any) {
    dbStatus = `unhealthy: ${err.message}`;
  }

  // Verify R2 Evidence Storage Binding
  const r2Status = env.EVIDENCE && typeof env.EVIDENCE.get === 'function' ? 'healthy' : 'unbound';

  // Verify KV Namespace Binding
  const kvStatus = env.SESSIONS && typeof env.SESSIONS.get === 'function' ? 'healthy' : 'unbound';

  // Verify Queues Binding
  const queueStatus = env.COLLATION_ALERTS_QUEUE && typeof env.COLLATION_ALERTS_QUEUE.send === 'function'
    ? 'healthy'
    : 'unbound';

  const dlqStatus = env.COLLATION_DLQ && typeof env.COLLATION_DLQ.send === 'function'
    ? 'healthy'
    : 'unbound';

  const totalTimeMs = Math.round((performance.now() - start) * 100) / 100;

  const isHealthy = dbStatus === 'healthy' && r2Status === 'healthy' && kvStatus === 'healthy' && queueStatus === 'healthy';

  return c.json({
    status: isHealthy ? 'healthy' : 'degraded',
    version: '2.0.0',
    environment: env.ENVIRONMENT || 'development',
    timestamp: new Date().toISOString(),
    total_time_ms: totalTimeMs,
    services: {
      d1_database: {
        status: dbStatus,
        latency_ms: dbLatencyMs,
      },
      r2_evidence_storage: {
        status: r2Status,
        bucket: 'electoral-evidence-v2',
      },
      kv_sessions: {
        status: kvStatus,
      },
      queues: {
        collation_alerts: queueStatus,
        collation_dlq: dlqStatus,
      },
    },
  }, isHealthy ? 200 : 503);
};

app.get('/health', healthCheckHandler);
app.get('/api/v2/health', healthCheckHandler);

// ── Phase 1 Geography & Reference Data APIs (Read-Only) ────────────────────
const geography = new Hono<{ Bindings: Env }>();

geography.get('/states', async (c) => {
  const db = createDb(c.env.DB);
  const data = await db.select().from(states).orderBy(states.name);
  return c.json({ success: true, count: data.length, data });
});

geography.get('/states/:stateCode', async (c) => {
  const db = createDb(c.env.DB);
  const stateCode = c.req.param('stateCode').toUpperCase();
  const [data] = await db.select().from(states).where(eq(states.code, stateCode)).limit(1);
  if (!data) {
    return c.json({ success: false, error: { code: 'NOT_FOUND', message: `State ${stateCode} not found` } }, 404);
  }
  return c.json({ success: true, data });
});

geography.get('/states/:stateCode/lgas', async (c) => {
  const db = createDb(c.env.DB);
  const stateCode = c.req.param('stateCode').toUpperCase();
  const data = await db.select().from(lgas).where(eq(lgas.stateCode, stateCode)).orderBy(lgas.name);
  return c.json({ success: true, count: data.length, data });
});

geography.get('/states/:stateCode/lgas/:lgaCode/wards', async (c) => {
  const db = createDb(c.env.DB);
  const stateCode = c.req.param('stateCode').toUpperCase();
  const lgaCode = c.req.param('lgaCode').toUpperCase();
  const data = await db.select().from(wards).where(
    and(eq(wards.stateCode, stateCode), eq(wards.lgaCode, lgaCode))
  ).orderBy(wards.name);
  return c.json({ success: true, count: data.length, data });
});

geography.get('/states/:stateCode/lgas/:lgaCode/wards/:wardCode/polling-units', async (c) => {
  const db = createDb(c.env.DB);
  const stateCode = c.req.param('stateCode').toUpperCase();
  const lgaCode = c.req.param('lgaCode').toUpperCase();
  const wardCode = c.req.param('wardCode').toUpperCase();
  const data = await db.select().from(pollingUnits).where(
    and(
      eq(pollingUnits.stateCode, stateCode),
      eq(pollingUnits.lgaCode, lgaCode),
      eq(pollingUnits.wardCode, wardCode)
    )
  ).orderBy(pollingUnits.name);
  return c.json({ success: true, count: data.length, data });
});

geography.get('/polling-units/search', async (c) => {
  const db = createDb(c.env.DB);
  const query = c.req.query('q') || '';
  const limit = Math.min(100, Math.max(1, parseInt(c.req.query('limit') || '20', 10)));
  if (!query || query.trim().length < 2) {
    return c.json({ success: false, error: { code: 'INVALID_QUERY', message: 'Search query must be at least 2 characters.' } }, 400);
  }
  const term = `%${query.trim()}%`;
  const data = await db
    .select()
    .from(pollingUnits)
    .where(
      sql`${pollingUnits.name} LIKE ${term} OR ${pollingUnits.delimitationCode} LIKE ${term}`
    )
    .limit(limit);
  return c.json({ success: true, count: data.length, data });
});

geography.get('/polling-units/:delimitationCode', async (c) => {
  const db = createDb(c.env.DB);
  const delimCode = c.req.param('delimitationCode');
  const [pu] = await db.select().from(pollingUnits).where(eq(pollingUnits.delimitationCode, delimCode)).limit(1);
  if (!pu) {
    return c.json({ success: false, error: { code: 'NOT_FOUND', message: `Polling unit ${delimCode} not found` } }, 404);
  }
  const [state] = await db.select().from(states).where(eq(states.code, pu.stateCode)).limit(1);
  const [lga] = await db.select().from(lgas).where(and(eq(lgas.stateCode, pu.stateCode), eq(lgas.code, pu.lgaCode))).limit(1);
  const [ward] = await db.select().from(wards).where(and(eq(wards.stateCode, pu.stateCode), eq(wards.lgaCode, pu.lgaCode), eq(wards.code, pu.wardCode))).limit(1);
  return c.json({
    success: true,
    data: {
      ...pu,
      hierarchy: {
        state: state || null,
        lga: lga || null,
        ward: ward || null,
      },
    },
  });
});

app.route('/api/v2/geography', geography);

// ── Phase 2 & 3 Authentication, Election Management & RBAC Endpoints ────────
app.route('/api/v2/auth', authRouter);
app.route('/api/v2/users', usersRouter);
app.route('/api/v2/admin/users', usersRouter);
app.route('/api/v2/roles', rolesRouter);
app.route('/api/v2/assignments', assignmentsRouter);
app.route('/api/v2/elections', electionsRouter);
app.route('/api/v2/contests', contestsRouter);
app.route('/api/v2/parties', partiesRouter);
app.route('/api/v2/candidates', candidatesRouter);
app.route('/api/v2/admin', adminRouter);
app.route('/api/v2/results', resultsRouter);
app.route('/api/v2/evidence', evidenceRouter);
app.route('/api/v2/sync', syncRouter);
app.route('/api/v2/collation', collationRouter);
app.route('/api/v2/public', publicRouter);

// ── Future Phase Boundary Stubs (Strictly 501 Not Implemented) ──────────────────
const notImplemented = (feature: string) => (c: any) =>
  c.json({
    success: false,
    error: {
      code: 'PHASE_BOUNDARY_RESTRICTION',
      message: `${feature} is scheduled for future implementation phases.`,
    },
  }, 501);

app.all('/api/v2/forensics/*', notImplemented('Forensics and Dispute Adjudication (Phase 8)'));

// 404 Handler
app.notFound((c) => {
  return c.json({
    success: false,
    error: {
      code: 'NOT_FOUND',
      message: `Resource not found: ${c.req.method} ${c.req.path}`,
    },
  }, 404);
});
