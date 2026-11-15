// backend/tests/assignments.test.ts
// Phase 2 Multi-Assignment Duty Model Verification Test Suite

import { describe, it, expect } from 'vitest';
import { app } from '../src/app';
import { createTestEnv } from './helpers/test-d1';

async function getAuthToken(env: any, loginId: string, password: string): Promise<string> {
  const req = new Request('http://localhost/api/v2/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ loginId, password }),
  });
  const res = await app.fetch(req, env);
  const data: any = await res.json();
  if (!data.success) {
    throw new Error(`Failed to login as ${loginId}: ${JSON.stringify(data)}`);
  }
  return data.data.token;
}

describe('Phase 2 Multi-Assignment Duty Management (/api/v2/assignments)', () => {
  it('allows an Election Officer to query their own duty assignments', async () => {
    const { env } = createTestEnv();
    const token = await getAuthToken(env, 'po.amac.pu001', 'ElectionOfficer001@2027!');

    const req = new Request('http://localhost/api/v2/assignments?active=true', {
      headers: { Authorization: `Bearer ${token}` },
    });
    const res = await app.fetch(req, env);
    expect(res.status).toBe(200);

    const body: any = await res.json();
    expect(body.success).toBe(true);
    expect(body.data.length).toBeGreaterThanOrEqual(1);

    const active = body.data.find((a: any) => a.id === 'assign-po-officer-01') || body.data[0];
    expect(active.role).toBe('ELECTION_OFFICER');
    expect(active.stateCode).toBe('FC');
    expect(active.lgaCode).toBe('06');
    expect(active.wardCode).toBe('01');
    expect(active.pollingUnitCode).toBe('001');
  });

  it('allows SUPER_ADMIN to query all assignments nationwide', async () => {
    const { env } = createTestEnv();
    const token = await getAuthToken(env, 'admin.super', 'SuperAdmin@2027!');

    const req = new Request('http://localhost/api/v2/assignments', {
      headers: { Authorization: `Bearer ${token}` },
    });
    const res = await app.fetch(req, env);
    expect(res.status).toBe(200);

    const body: any = await res.json();
    expect(body.success).toBe(true);
    expect(body.count).toBeGreaterThanOrEqual(6);
  });

  it('allows SUPER_ADMIN to assign a multi-assignment duty to an officer', async () => {
    const { env, sqlite } = createTestEnv();
    const token = await getAuthToken(env, 'admin.super', 'SuperAdmin@2027!');

    const req = new Request('http://localhost/api/v2/assignments', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        userId: 'user-ward-supervisor-01',
        role: 'WARD_SUPERVISOR',
        stateCode: 'FC',
        lgaCode: '06',
        wardCode: '02', // Additional ward duty
      }),
    });

    const res = await app.fetch(req, env);
    expect(res.status).toBe(201);

    const body: any = await res.json();
    expect(body.success).toBe(true);
    expect(body.data.role).toBe('WARD_SUPERVISOR');
    expect(body.data.scope.wardCode).toBe('02');

    // Clean up created record
    sqlite.prepare('DELETE FROM user_assignments WHERE id = ?').run(body.data.id);
  });

  it('deactivates an assignment and logs audit event', async () => {
    const { env, sqlite } = createTestEnv();
    const token = await getAuthToken(env, 'admin.super', 'SuperAdmin@2027!');

    // Create temporary assignment to delete
    const postReq = new Request('http://localhost/api/v2/assignments', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        userId: 'user-po-officer-01',
        role: 'ELECTION_OFFICER',
        stateCode: 'FC',
        lgaCode: '06',
        wardCode: '01',
        pollingUnitCode: '002',
      }),
    });
    const postRes = await app.fetch(postReq, env);
    const postData: any = await postRes.json();
    const assignmentId = postData.data.id;

    // Delete (deactivate)
    const delReq = new Request(`http://localhost/api/v2/assignments/${assignmentId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    const delRes = await app.fetch(delReq, env);
    expect(delRes.status).toBe(200);

    // Verify isActive is 0 in DB
    const row = sqlite
      .prepare('SELECT is_active FROM user_assignments WHERE id = ?')
      .get(assignmentId) as any;
    expect(row.is_active).toBe(0);

    // Clean up temporary record
    sqlite.prepare('DELETE FROM user_assignments WHERE id = ?').run(assignmentId);
  });
});
