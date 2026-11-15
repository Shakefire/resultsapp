// backend/tests/rbac.test.ts
// Phase 2 Role-Based Access Control, Scoping, and Rule A Result Editing Test Suite

import { describe, it, expect } from 'vitest';
import { app } from '../src/app';
import { createTestEnv } from './helpers/test-d1';

async function getAuthToken(env: any, loginId: string, password: string):Promise<string> {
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

describe('Phase 2 Canonical Roles & Capabilities Catalog (/api/v2/roles)', () => {
  it('GET /api/v2/roles returns all 5 canonical roles and explicitly highlights Rule A restriction', async () => {
    const { env } = createTestEnv();
    const token = await getAuthToken(env, 'admin.super', 'SuperAdmin@2027!');

    const req = new Request('http://localhost/api/v2/roles', {
      headers: { Authorization: `Bearer ${token}` },
    });
    const res = await app.fetch(req, env);
    expect(res.status).toBe(200);

    const body: any = await res.json();
    expect(body.success).toBe(true);
    expect(body.canonicalRoles).toEqual([
      'SUPER_ADMIN',
      'STATE_ADMIN',
      'LGA_ADMIN',
      'WARD_SUPERVISOR',
      'ELECTION_OFFICER',
    ]);
    expect(body.ruleANote).toContain('Authoritative Business Rule A: Only SUPER_ADMIN');

    // Only SUPER_ADMIN has canEditResults: true
    const superAdminRole = body.roles.find((r: any) => r.role === 'SUPER_ADMIN');
    expect(superAdminRole.canEditResults).toBe(true);

    const nonSuperRoles = body.roles.filter((r: any) => r.role !== 'SUPER_ADMIN');
    for (const r of nonSuperRoles) {
      expect(r.canEditResults).toBe(false);
    }
  });
});

describe('Phase 2 User Provisioning Boundaries & Privilege Escalation Prevention', () => {
  it('denies user listing to WARD_SUPERVISOR and ELECTION_OFFICER (403 Forbidden)', async () => {
    const { env } = createTestEnv();

    const poToken = await getAuthToken(env, 'po.amac.pu001', 'ElectionOfficer001@2027!');
    const poReq = new Request('http://localhost/api/v2/users', {
      headers: { Authorization: `Bearer ${poToken}` },
    });
    const poRes = await app.fetch(poReq, env);
    expect(poRes.status).toBe(403);

    const supToken = await getAuthToken(env, 'supervisor.ward.01', 'WardSupervisor01@2027!');
    const supReq = new Request('http://localhost/api/v2/users', {
      headers: { Authorization: `Bearer ${supToken}` },
    });
    const supRes = await app.fetch(supReq, env);
    expect(supRes.status).toBe(403);
  });

  it('allows SUPER_ADMIN to list all users nationwide', async () => {
    const { env } = createTestEnv();
    const token = await getAuthToken(env, 'admin.super', 'SuperAdmin@2027!');

    const req = new Request('http://localhost/api/v2/users', {
      headers: { Authorization: `Bearer ${token}` },
    });
    const res = await app.fetch(req, env);
    expect(res.status).toBe(200);

    const body: any = await res.json();
    expect(body.success).toBe(true);
    expect(body.count).toBeGreaterThanOrEqual(6);
  });

  it('prevents Vertical Privilege Escalation: STATE_ADMIN cannot provision a SUPER_ADMIN', async () => {
    const { env } = createTestEnv();
    const laAdminToken = await getAuthToken(env, 'admin.state.lagos', 'StateAdminLA@2027!');

    const req = new Request('http://localhost/api/v2/users', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${laAdminToken}`,
      },
      body: JSON.stringify({
        loginId: 'rogue.super.admin',
        fullName: 'Rogue Admin',
        password: 'Password@2027!',
        role: 'SUPER_ADMIN',
        stateCode: 'LA',
      }),
    });

    const res = await app.fetch(req, env);
    expect(res.status).toBe(403);

    const body: any = await res.json();
    expect(body.success).toBe(false);
    expect(body.error.code).toBe('FORBIDDEN_PROVISIONING');
    expect(body.error.message).toContain('Vertical Privilege Escalation Denied');
  });

  it('prevents Horizontal Boundary Violation: Lagos STATE_ADMIN cannot provision users in Kano State (KN)', async () => {
    const { env } = createTestEnv();
    const laAdminToken = await getAuthToken(env, 'admin.state.lagos', 'StateAdminLA@2027!');

    const req = new Request('http://localhost/api/v2/users', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${laAdminToken}`,
      },
      body: JSON.stringify({
        loginId: 'kano.officer.01',
        fullName: 'Kano Election Officer',
        password: 'Password@2027!',
        role: 'ELECTION_OFFICER',
        stateCode: 'KN', // Outside Lagos State
        lgaCode: '01',
        wardCode: '01',
        pollingUnitCode: '001',
      }),
    });

    const res = await app.fetch(req, env);
    expect(res.status).toBe(403);

    const body: any = await res.json();
    expect(body.success).toBe(false);
    expect(body.error.code).toBe('FORBIDDEN_PROVISIONING');
    expect(body.error.message).toContain('Horizontal Boundary Denied');
  });

  it('allows STATE_ADMIN to provision an ELECTION_OFFICER within their assigned state', async () => {
    const { env, sqlite } = createTestEnv();
    const laAdminToken = await getAuthToken(env, 'admin.state.lagos', 'StateAdminLA@2027!');

    const newLoginId = `po.lagos.test.${Date.now()}`;
    const req = new Request('http://localhost/api/v2/users', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${laAdminToken}`,
      },
      body: JSON.stringify({
        loginId: newLoginId,
        fullName: 'Lagos New Polling Unit Officer',
        password: 'ValidOfficerPassword@2027!',
        role: 'ELECTION_OFFICER',
        stateCode: 'LA',
        lgaCode: '01',
        wardCode: '01',
        pollingUnitCode: '001',
      }),
    });

    const res = await app.fetch(req, env);
    expect(res.status).toBe(201);

    const body: any = await res.json();
    expect(body.success).toBe(true);
    expect(body.data.loginId).toBe(newLoginId);
    expect(body.data.role).toBe('ELECTION_OFFICER');

    // Self cleanup
    sqlite.prepare('DELETE FROM user_assignments WHERE user_id = ?').run(body.data.id);
    sqlite.prepare('DELETE FROM user_credentials WHERE user_id = ?').run(body.data.id);
    sqlite.prepare('DELETE FROM users WHERE id = ?').run(body.data.id);
  });
});

describe('Authoritative Business Rule A: STRICT Result Modification Restrictions', () => {
  it('ELECTION_OFFICER is FORBIDDEN from editing submitted results (403)', async () => {
    const { env } = createTestEnv();
    const token = await getAuthToken(env, 'po.amac.pu001', 'ElectionOfficer001@2027!');

    const req = new Request('http://localhost/api/v2/admin/results/sub-001/edit', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ reason: 'Attempted edit by PO' }),
    });

    const res = await app.fetch(req, env);
    expect(res.status).toBe(403);

    const body: any = await res.json();
    expect(body.success).toBe(false);
    expect(body.error.code).toBe('FORBIDDEN_RESULT_MODIFICATION');
    expect(body.error.message).toContain('Authoritative Business Rule A: Only SUPER_ADMIN');
  });

  it('WARD_SUPERVISOR is FORBIDDEN from editing submitted results (403)', async () => {
    const { env } = createTestEnv();
    const token = await getAuthToken(env, 'supervisor.ward.01', 'WardSupervisor01@2027!');

    const req = new Request('http://localhost/api/v2/admin/results/sub-001/edit', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ reason: 'Attempted edit by Ward Supervisor' }),
    });

    const res = await app.fetch(req, env);
    expect(res.status).toBe(403);

    const body: any = await res.json();
    expect(body.error.code).toBe('FORBIDDEN_RESULT_MODIFICATION');
  });

  it('LGA_ADMIN is FORBIDDEN from editing submitted results (403)', async () => {
    const { env } = createTestEnv();
    const token = await getAuthToken(env, 'admin.lga.amac', 'LgaAdminAMAC@2027!');

    const req = new Request('http://localhost/api/v2/admin/results/sub-001/edit', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ reason: 'Attempted edit by LGA Admin' }),
    });

    const res = await app.fetch(req, env);
    expect(res.status).toBe(403);

    const body: any = await res.json();
    expect(body.error.code).toBe('FORBIDDEN_RESULT_MODIFICATION');
  });

  it('STATE_ADMIN is FORBIDDEN from editing submitted results (403)', async () => {
    const { env } = createTestEnv();
    const token = await getAuthToken(env, 'admin.state.lagos', 'StateAdminLA@2027!');

    const req = new Request('http://localhost/api/v2/admin/results/sub-001/edit', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ reason: 'Attempted edit by State Admin' }),
    });

    const res = await app.fetch(req, env);
    expect(res.status).toBe(403);

    const body: any = await res.json();
    expect(body.error.code).toBe('FORBIDDEN_RESULT_MODIFICATION');
  });

  it('SUPER_ADMIN is authorized to edit submitted results (200 OK) with tamper-evident audit logging', async () => {
    const { env, sqlite } = createTestEnv();
    const token = await getAuthToken(env, 'admin.super', 'SuperAdmin@2027!');

    const req = new Request('http://localhost/api/v2/admin/results/sub-test-001/edit', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        reason: 'Recount authorized by National Collation Center',
        before: { party_apc: 120, party_pdp: 110 },
        after: { party_apc: 125, party_pdp: 110 },
      }),
    });

    const res = await app.fetch(req, env);
    expect(res.status).toBe(200);

    const body: any = await res.json();
    expect(body.success).toBe(true);
    expect(body.data.adjustedBy).toBe('admin.super');

    // Verify tamper-evident audit log record
    const auditRecord = sqlite
      .prepare(
        "SELECT * FROM audit_events WHERE action = 'RESULT_CORRECTED' AND entity_id = 'sub-test-001' LIMIT 1"
      )
      .get() as any;

    expect(auditRecord).toBeDefined();
    expect(auditRecord.actor_id).toBe('user-super-admin-01');
    expect(auditRecord.action).toBe('RESULT_CORRECTED');
    expect(auditRecord.reason).toContain('Super Admin authorized edit');
  });
});

describe('Phase 2 Administrative Audit Logging Query Endpoint', () => {
  it('denies audit logs access to non-SUPER_ADMIN users (403)', async () => {
    const { env } = createTestEnv();
    const token = await getAuthToken(env, 'admin.state.lagos', 'StateAdminLA@2027!');

    const req = new Request('http://localhost/api/v2/admin/audit-logs', {
      headers: { Authorization: `Bearer ${token}` },
    });
    const res = await app.fetch(req, env);
    expect(res.status).toBe(403);
  });

  it('allows SUPER_ADMIN to query security audit logs', async () => {
    const { env } = createTestEnv();
    const token = await getAuthToken(env, 'admin.super', 'SuperAdmin@2027!');

    const req = new Request('http://localhost/api/v2/admin/audit-logs?limit=10', {
      headers: { Authorization: `Bearer ${token}` },
    });
    const res = await app.fetch(req, env);
    expect(res.status).toBe(200);

    const body: any = await res.json();
    expect(body.success).toBe(true);
    expect(Array.isArray(body.data)).toBe(true);
  });
});
