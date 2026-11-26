// backend/tests/account-provisioning-lifecycle.test.ts
// Verification of Account Provisioning and Lifecycle Implementation Addendum

import { describe, it, expect, beforeEach } from 'vitest';
import { app } from '../src/app';
import { createTestEnv } from './helpers/test-d1';

describe('Account Provisioning and Lifecycle Implementation Addendum', () => {
  let env: any;

  beforeEach(() => {
    const res = createTestEnv();
    env = res.env;
  });

  async function loginAs(loginId: string, passwordPlain: string) {
    const res = await app.request('/api/v2/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ loginId, password: passwordPlain }),
    }, env);
    const body: any = await res.json();
    return { res, body, token: body.data?.token as string };
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // 1. Prohibition of Public Registration & Public Password Reset
  // ─────────────────────────────────────────────────────────────────────────────
  describe('1. Public Registration and Password Reset Prohibition', () => {
    it('strictly forbids public registration: POST /api/v2/auth/register returns 403', async () => {
      const res = await app.request('/api/v2/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          loginId: 'public.applicant',
          fullName: 'Public Applicant',
          password: 'Password123!',
          role: 'ELECTION_OFFICER',
        }),
      }, env);

      expect(res.status).toBe(403);
      const body: any = await res.json();
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('PUBLIC_REGISTRATION_FORBIDDEN');
      expect(body.error.message).toContain('Public registration is forbidden');
    });

    it('strictly forbids public forgot-password: POST /api/v2/auth/forgot-password returns 403', async () => {
      const res = await app.request('/api/v2/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          loginId: 'po.amac.pu001',
        }),
      }, env);

      expect(res.status).toBe(403);
      const body: any = await res.json();
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('PUBLIC_PASSWORD_RESET_FORBIDDEN');
      expect(body.error.message).toContain('Public password reset is disabled');
    });
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // 2. Administrator-Only Provisioning & Role Scoping
  // ─────────────────────────────────────────────────────────────────────────────
  describe('2. Administrator-Only Provisioning & Role Scoping', () => {
    it('forbids ordinary provisioning of SUPER_ADMIN accounts (bootstrap only)', async () => {
      const { token: superToken } = await loginAs('admin.super', 'SuperAdmin@2027!');

      const res = await app.request('/api/v2/users', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${superToken}`,
        },
        body: JSON.stringify({
          loginId: 'super.admin.two',
          fullName: 'Second Super Admin',
          role: 'SUPER_ADMIN',
        }),
      }, env);

      expect(res.status).toBe(403);
      const body: any = await res.json();
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('FORBIDDEN_PROVISIONING');
      expect(body.error.message).toContain('SUPER_ADMIN accounts cannot be created');
    });

    it('generates a strong temporary password when password is not supplied and sets mustChangePassword=1', async () => {
      const { token: stateToken } = await loginAs('admin.state.lagos', 'StateAdminLA@2027!');
      const uniqueLogin = `officer.test.${Date.now()}`;

      const res = await app.request('/api/v2/users', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${stateToken}`,
        },
        body: JSON.stringify({
          loginId: uniqueLogin,
          fullName: 'Unique Test Polling Officer',
          role: 'ELECTION_OFFICER',
          stateCode: 'LA',
          lgaCode: '08',
          wardCode: '01',
          pollingUnitCode: '099',
        }),
      }, env);

      expect(res.status).toBe(201);
      const body: any = await res.json();
      expect(body.success).toBe(true);
      expect(body.data.mustChangePassword).toBe(true);
      expect(body.data.temporaryPassword).toBeDefined();
      expect(body.data.temporaryPassword.length).toBeGreaterThanOrEqual(12);

      // Verify new user can login with generated temporary password
      const loginRes = await loginAs(uniqueLogin, body.data.temporaryPassword);
      expect(loginRes.res.status).toBe(200);
      expect(loginRes.body.data.user.mustChangePassword).toBe(true);
    });

    it('supports route mirroring on /api/v2/admin/users', async () => {
      const { token: superToken } = await loginAs('admin.super', 'SuperAdmin@2027!');
      const uniqueLogin = `state.admin.${Date.now()}`;

      const res = await app.request('/api/v2/admin/users', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${superToken}`,
        },
        body: JSON.stringify({
          loginId: uniqueLogin,
          fullName: 'Mirror Test Administrator',
          role: 'STATE_ADMIN',
          stateCode: 'OG',
        }),
      }, env);

      expect(res.status).toBe(201);
      const body: any = await res.json();
      expect(body.success).toBe(true);
      expect(body.data.role).toBe('STATE_ADMIN');
    });
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // 3. Account Lifecycle Management (Suspend, Reactivate, Deactivate, Immediate Lock)
  // ─────────────────────────────────────────────────────────────────────────────
  describe('3. Account Lifecycle Management & Session Revocation', () => {
    it('suspends an account, blocks login (403 ACCOUNT_SUSPENDED), and revokes active sessions immediately', async () => {
      const { token: stateToken } = await loginAs('admin.state.lagos', 'StateAdminLA@2027!');
      const targetLogin = `officer.lifecycle.${Date.now()}`;

      // 1. Provision target officer
      const createRes = await app.request('/api/v2/users', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${stateToken}`,
        },
        body: JSON.stringify({
          loginId: targetLogin,
          fullName: 'Lifecycle Target Officer',
          role: 'ELECTION_OFFICER',
          password: 'InitialPassword123!',
          stateCode: 'LA',
          lgaCode: '08',
          wardCode: '01',
          pollingUnitCode: '001',
        }),
      }, env);
      expect(createRes.status).toBe(201);
      const createBody: any = await createRes.json();
      const targetUserId = createBody.data.id;

      // 2. Officer logs in and gets active session
      const officerLogin = await loginAs(targetLogin, 'InitialPassword123!');
      expect(officerLogin.res.status).toBe(200);
      const officerToken = officerLogin.token;

      // Confirm officer token works
      const meResBefore = await app.request('/api/v2/auth/me', {
        headers: { Authorization: `Bearer ${officerToken}` },
      }, env);
      expect(meResBefore.status).toBe(200);

      // 3. State Admin suspends officer account
      const suspendRes = await app.request(`/api/v2/users/${targetUserId}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${stateToken}`,
        },
        body: JSON.stringify({ status: 'suspended', reason: 'Field integrity investigation' }),
      }, env);

      expect(suspendRes.status).toBe(200);
      const suspendBody: any = await suspendRes.json();
      expect(suspendBody.data.status).toBe('suspended');

      // 4. Immediate session revocation: Existing token is immediately rejected
      const meResAfter = await app.request('/api/v2/auth/me', {
        headers: { Authorization: `Bearer ${officerToken}` },
      }, env);
      expect([401, 403]).toContain(meResAfter.status);

      // 5. Officer tries to login while suspended
      const retryLogin = await loginAs(targetLogin, 'InitialPassword123!');
      expect(retryLogin.res.status).toBe(403);
      expect(retryLogin.body.error.code).toBe('ACCOUNT_SUSPENDED');

      // 6. State Admin reactivates the account
      const reactivateRes = await app.request(`/api/v2/users/${targetUserId}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${stateToken}`,
        },
        body: JSON.stringify({ status: 'active', reason: 'Investigation concluded favorably' }),
      }, env);
      expect(reactivateRes.status).toBe(200);

      // 7. Officer can now login again
      const relogin = await loginAs(targetLogin, 'InitialPassword123!');
      expect(relogin.res.status).toBe(200);
    });

    it('rejects attempt to alter own account operational status (400 CANNOT_MODIFY_SELF)', async () => {
      const { token: stateToken } = await loginAs('admin.state.lagos', 'StateAdminLA@2027!');

      const res = await app.request('/api/v2/users/user-state-admin-la/status', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${stateToken}`,
        },
        body: JSON.stringify({ status: 'suspended' }),
      }, env);

      expect(res.status).toBe(400);
      const body: any = await res.json();
      expect(body.error.code).toBe('CANNOT_MODIFY_SELF');
    });

    it('prevents non-super admin from suspending or modifying a SUPER_ADMIN account', async () => {
      const { token: stateToken } = await loginAs('admin.state.lagos', 'StateAdminLA@2027!');

      const res = await app.request('/api/v2/users/user-super-admin-01/status', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${stateToken}`,
        },
        body: JSON.stringify({ status: 'suspended' }),
      }, env);

      expect(res.status).toBe(403);
      const body: any = await res.json();
      expect(body.error.code).toBe('FORBIDDEN');
    });
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // 4. Administrator-Controlled Password Reset & First-Login Password Change
  // ─────────────────────────────────────────────────────────────────────────────
  describe('4. Administrator-Controlled Password Reset & Rotation', () => {
    it('issues an administrator password reset, revokes sessions, and requires first-login change', async () => {
      const { token: stateToken } = await loginAs('admin.state.lagos', 'StateAdminLA@2027!');
      const targetLogin = `officer.reset.${Date.now()}`;

      // Provision user
      const createRes = await app.request('/api/v2/users', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${stateToken}`,
        },
        body: JSON.stringify({
          loginId: targetLogin,
          fullName: 'Reset Target Officer',
          role: 'ELECTION_OFFICER',
          password: 'OriginalPassword123!',
          stateCode: 'LA',
          lgaCode: '08',
          wardCode: '01',
          pollingUnitCode: '001',
        }),
      }, env);
      const createBody: any = await createRes.json();
      const targetUserId = createBody.data.id;

      // Admin triggers reset
      const resetRes = await app.request(`/api/v2/users/${targetUserId}/reset-password`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${stateToken}`,
        },
        body: JSON.stringify({}),
      }, env);

      expect(resetRes.status).toBe(200);
      const resetBody: any = await resetRes.json();
      expect(resetBody.success).toBe(true);
      const tempPass = resetBody.data.temporaryPassword;
      expect(tempPass).toBeDefined();

      // Officer logs in with temporary password
      const officerLogin = await loginAs(targetLogin, tempPass);
      expect(officerLogin.res.status).toBe(200);
      expect(officerLogin.body.data.user.mustChangePassword).toBe(true);
      const officerToken = officerLogin.token;

      // Officer rotates password via /api/v2/auth/change-password
      const changeRes = await app.request('/api/v2/auth/change-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${officerToken}`,
        },
        body: JSON.stringify({
          currentPassword: tempPass,
          newPassword: 'MyNewPermanentPassword2027!',
        }),
      }, env);

      expect(changeRes.status).toBe(200);

      // Verify login with new password succeeds and mustChangePassword is false
      const newLogin = await loginAs(targetLogin, 'MyNewPermanentPassword2027!');
      expect(newLogin.res.status).toBe(200);
      expect(newLogin.body.data.user.mustChangePassword).toBe(false);
    });
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // 5. Session Revocation & Audit Verification
  // ─────────────────────────────────────────────────────────────────────────────
  describe('5. Session Revocation & Audit Trail', () => {
    it('allows an administrator to revoke all active sessions for a managed user', async () => {
      const { token: stateToken } = await loginAs('admin.state.lagos', 'StateAdminLA@2027!');
      const targetLogin = `officer.session.${Date.now()}`;

      // Provision user
      const createRes = await app.request('/api/v2/users', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${stateToken}`,
        },
        body: JSON.stringify({
          loginId: targetLogin,
          fullName: 'Session Target Officer',
          role: 'ELECTION_OFFICER',
          password: 'SessionPassword123!',
          stateCode: 'LA',
          lgaCode: '08',
          wardCode: '01',
          pollingUnitCode: '001',
        }),
      }, env);
      const createBody: any = await createRes.json();
      const targetUserId = createBody.data.id;

      // User logs in and gets session
      const officerLogin = await loginAs(targetLogin, 'SessionPassword123!');
      const officerToken = officerLogin.token;

      // Admin revokes all sessions
      const revokeRes = await app.request(`/api/v2/users/${targetUserId}/sessions/revoke`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${stateToken}`,
        },
      }, env);

      expect(revokeRes.status).toBe(200);
      const revokeBody: any = await revokeRes.json();
      expect(revokeBody.success).toBe(true);
      expect(revokeBody.data.revokedCount).toBeGreaterThanOrEqual(1);

      // Verify officer token is now invalidated
      const meRes = await app.request('/api/v2/auth/me', {
        headers: { Authorization: `Bearer ${officerToken}` },
      }, env);
      expect(meRes.status).toBe(401);
    });

    it('queries user security audit trail via GET /api/v2/users/:id/audit', async () => {
      const { token: superToken } = await loginAs('admin.super', 'SuperAdmin@2027!');

      const auditRes = await app.request('/api/v2/users/user-po-officer-01/audit', {
        headers: { Authorization: `Bearer ${superToken}` },
      }, env);

      expect(auditRes.status).toBe(200);
      const auditBody: any = await auditRes.json();
      expect(auditBody.success).toBe(true);
      expect(Array.isArray(auditBody.data)).toBe(true);
    });
  });
});
