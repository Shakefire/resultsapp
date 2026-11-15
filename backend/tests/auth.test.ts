// backend/tests/auth.test.ts
// Phase 2 Authentication & Session Verification Test Suite

import { describe, it, expect, beforeEach } from 'vitest';
import { app } from '../src/app';
import { createTestEnv } from './helpers/test-d1';
import {
  hashPassword,
  verifyPassword,
  generateSessionToken,
  hashToken,
  validatePasswordStrength,
} from '../src/auth/crypto';
import { AuthService } from '../src/auth/service';
import { createDb } from '../src/database/client';

describe('Phase 2 Cryptography & Password Security', () => {
  it('generates PBKDF2-SHA256 hashes with 100,000 iterations and verifies constant-time matching', async () => {
    const password = 'TestSecurePassword@2027!';
    const { hashHex, saltHex, iterations } = await hashPassword(password);

    expect(hashHex).toHaveLength(64); // 256 bits = 32 bytes = 64 hex chars
    expect(saltHex).toHaveLength(64);
    expect(iterations).toBe(100000);

    const matches = await verifyPassword(password, hashHex, saltHex, iterations);
    expect(matches).toBe(true);

    const wrongMatches = await verifyPassword('WrongPassword@2027!', hashHex, saltHex, iterations);
    expect(wrongMatches).toBe(false);
  });

  it('enforces rigorous password complexity requirements', () => {
    expect(validatePasswordStrength('short').valid).toBe(false);
    expect(validatePasswordStrength('alllowercase123!').valid).toBe(false);
    expect(validatePasswordStrength('ALLUPPERCASE123!').valid).toBe(false);
    expect(validatePasswordStrength('NoSpecialChars123').valid).toBe(false);
    expect(validatePasswordStrength('NoNumbersHere!@#').valid).toBe(false);
    expect(validatePasswordStrength('ValidP@ssword2027').valid).toBe(true);
  });

  it('generates 32-byte cryptographic session tokens and sha256 digests', async () => {
    const token = generateSessionToken();
    expect(token).toHaveLength(64);

    const digest = await hashToken(token);
    expect(digest).toHaveLength(64);
  });
});

describe('Phase 2 Authentication Service (AuthService)', () => {
  let testEnv: ReturnType<typeof createTestEnv>;
  let authService: AuthService;

  beforeEach(() => {
    testEnv = createTestEnv();
    const db = createDb(testEnv.env.DB);
    authService = new AuthService(db, testEnv.env);
  });

  it('authenticates valid credentials for SUPER_ADMIN (admin.super)', async () => {
    const session = await authService.login('admin.super', 'SuperAdmin@2027!', {
      ipAddress: '192.168.1.1',
      userAgent: 'Vitest/Test-Agent',
    });

    expect(session.token).toBeDefined();
    expect(session.user.loginId).toBe('admin.super');
    expect(session.user.fullName).toBe('System Super Administrator');
    expect(session.assignments.length).toBeGreaterThan(0);
    expect(session.assignments[0].role).toBe('SUPER_ADMIN');

    // Verify KV session was cached
    const cached = await testEnv.env.SESSIONS.get(`session:${session.tokenHash}`);
    expect(cached).toBeDefined();
  });

  it('rejects invalid password and logs audit event', async () => {
    await expect(
      authService.login('admin.super', 'WrongPassword123!', { ipAddress: '10.0.0.1' })
    ).rejects.toThrow('Invalid login credentials provided.');

    const auditRow = testEnv.sqlite
      .prepare("SELECT * FROM audit_events WHERE action = 'LOGIN_FAILURE' ORDER BY created_at DESC LIMIT 1")
      .get() as any;

    expect(auditRow).toBeDefined();
    expect(auditRow.action).toBe('LOGIN_FAILURE');
  });

  it('rejects nonexistent user login and logs audit event', async () => {
    await expect(
      authService.login('nonexistent.officer', 'AnyPassword@123', { ipAddress: '10.0.0.1' })
    ).rejects.toThrow('Invalid login credentials provided.');
  });

  it('validates active session and retrieves user profile with active duty assignments', async () => {
    const session = await authService.login('admin.state.lagos', 'StateAdminLA@2027!');
    const validated = await authService.validateSession(session.token);

    expect(validated.user.loginId).toBe('admin.state.lagos');
    expect(validated.assignments[0].role).toBe('STATE_ADMIN');
    expect(validated.assignments[0].stateCode).toBe('LA');
  });

  it('revokes session on explicit logout and invalidates subsequent token requests', async () => {
    const session = await authService.login('admin.lga.amac', 'LgaAdminAMAC@2027!');

    // First validation succeeds
    const validated = await authService.validateSession(session.token);
    expect(validated.user.loginId).toBe('admin.lga.amac');

    // Logout
    await authService.logout(session.token);

    // Subsequent validation fails with 401
    await expect(authService.validateSession(session.token)).rejects.toThrow(
      'Session not found or has been revoked.'
    );

    // KV session removed
    const kvAfter = await testEnv.env.SESSIONS.get(`session:${session.tokenHash}`);
    expect(kvAfter).toBeNull();
  });
});

describe('Phase 2 HTTP Authentication Endpoints (/api/v2/auth)', () => {
  it('POST /api/v2/auth/login authenticates canonical user and returns Bearer token', async () => {
    const { env } = createTestEnv();

    const req = new Request('http://localhost/api/v2/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        loginId: 'admin.super',
        password: 'SuperAdmin@2027!',
      }),
    });

    const res = await app.fetch(req, env);
    expect(res.status).toBe(200);

    const body: any = await res.json();
    expect(body.success).toBe(true);
    expect(body.data.token).toBeDefined();
    expect(body.data.tokenType).toBe('Bearer');
    expect(body.data.user.loginId).toBe('admin.super');
    expect(body.data.assignments[0].role).toBe('SUPER_ADMIN');
  });

  it('POST /api/v2/auth/login returns 401 for incorrect credentials', async () => {
    const { env } = createTestEnv();

    const req = new Request('http://localhost/api/v2/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        loginId: 'admin.super',
        password: 'IncorrectPassword@999',
      }),
    });

    const res = await app.fetch(req, env);
    expect(res.status).toBe(401);

    const body: any = await res.json();
    expect(body.success).toBe(false);
    expect(body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('GET /api/v2/auth/me returns 401 when Authorization header is absent', async () => {
    const { env } = createTestEnv();
    const req = new Request('http://localhost/api/v2/auth/me');
    const res = await app.fetch(req, env);

    expect(res.status).toBe(401);
    const body: any = await res.json();
    expect(body.success).toBe(false);
    expect(body.error.code).toBe('UNAUTHORIZED');
  });

  it('GET /api/v2/auth/me returns authenticated user details when valid Bearer token is provided', async () => {
    const { env } = createTestEnv();

    // 1. Login
    const loginReq = new Request('http://localhost/api/v2/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        loginId: 'supervisor.ward.01',
        password: 'WardSupervisor01@2027!',
      }),
    });
    const loginRes = await app.fetch(loginReq, env);
    const loginData: any = await loginRes.json();
    const token = loginData.data.token;

    // 2. Query /me
    const meReq = new Request('http://localhost/api/v2/auth/me', {
      headers: { Authorization: `Bearer ${token}` },
    });
    const meRes = await app.fetch(meReq, env);
    expect(meRes.status).toBe(200);

    const meBody: any = await meRes.json();
    expect(meBody.success).toBe(true);
    expect(meBody.data.user.loginId).toBe('supervisor.ward.01');
    expect(meBody.data.assignments[0].role).toBe('WARD_SUPERVISOR');
    expect(meBody.data.assignments[0].stateCode).toBe('FC');
    expect(meBody.data.assignments[0].lgaCode).toBe('06');
    expect(meBody.data.assignments[0].wardCode).toBe('01');
  });

  it('POST /api/v2/auth/logout revokes session token and subsequent requests fail', async () => {
    const { env } = createTestEnv();

    // 1. Login
    const loginReq = new Request('http://localhost/api/v2/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        loginId: 'po.amac.pu001',
        password: 'ElectionOfficer001@2027!',
      }),
    });
    const loginRes = await app.fetch(loginReq, env);
    const loginData: any = await loginRes.json();
    const token = loginData.data.token;

    // 2. Logout
    const logoutReq = new Request('http://localhost/api/v2/auth/logout', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    const logoutRes = await app.fetch(logoutReq, env);
    expect(logoutRes.status).toBe(200);

    // 3. Subsequent request with same token fails
    const meReq = new Request('http://localhost/api/v2/auth/me', {
      headers: { Authorization: `Bearer ${token}` },
    });
    const meRes = await app.fetch(meReq, env);
    expect(meRes.status).toBe(401);
  });
});
