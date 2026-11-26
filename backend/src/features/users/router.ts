// backend/src/features/users/router.ts
// User Management Endpoints (/api/v2/users & /api/v2/admin/users)

import { Hono } from 'hono';
import { eq, and, inArray, sql, or, desc } from 'drizzle-orm';
import type { Env } from '../../types/env';
import { createDb } from '../../database/client';
import { authMiddleware, type AuthVariables } from '../../middleware/auth';
import {
  isSuperAdmin,
  canProvisionTarget,
  canManageTargetUser,
  requireRoles,
} from '../../middleware/rbac';
import {
  users,
  userAssignments,
  userCredentials,
  userSessions,
  CANONICAL_ROLES,
  type CanonicalRole,
} from '../../database/schema/users';
import { auditEvents } from '../../database/schema/audit';
import { hashPassword, validatePasswordStrength } from '../../auth/crypto';

export const usersRouter = new Hono<{ Bindings: Env; Variables: AuthVariables }>();

// All user management routes require valid authentication
usersRouter.use('*', authMiddleware);

/**
 * Generate a cryptographically secure random temporary password (minimum 12 chars).
 */
export function generateSecureTemporaryPassword(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%^&*';
  const array = new Uint8Array(12);
  crypto.getRandomValues(array);
  let pwd = '';
  for (let i = 0; i < array.length; i++) {
    pwd += chars[array[i] % chars.length];
  }
  if (!/[A-Z]/.test(pwd)) pwd = 'A' + pwd.slice(1);
  if (!/[a-z]/.test(pwd)) pwd = pwd.slice(0, 1) + 'a' + pwd.slice(2);
  if (!/[0-9]/.test(pwd)) pwd = pwd.slice(0, 2) + '9' + pwd.slice(3);
  if (!/[!@#$%^&*]/.test(pwd)) pwd = pwd.slice(0, 3) + '!' + pwd.slice(4);
  return pwd;
}

/**
 * GET /api/v2/users
 * Scoped user listing based on caller's administrative domain
 */
usersRouter.get('/', requireRoles('SUPER_ADMIN', 'STATE_ADMIN', 'LGA_ADMIN'), async (c) => {
  const caller = c.get('user');
  const assignments = c.get('assignments');
  const db = createDb(c.env.DB);

  const search = c.req.query('search')?.trim().toLowerCase();
  const roleFilter = c.req.query('role')?.trim().toUpperCase();
  const statusFilter =
    c.req.query('status')?.trim().toLowerCase() ||
    c.req.query('accountStatus')?.trim().toLowerCase();
  const reqState = c.req.query('stateCode')?.trim().toUpperCase();
  const reqLga = c.req.query('lgaCode') ? String(c.req.query('lgaCode')).padStart(2, '0') : null;
  const reqWard = c.req.query('wardCode') ? String(c.req.query('wardCode')).padStart(2, '0') : null;

  let allowedUserIds: string[] | null = null;

  if (!isSuperAdmin(assignments)) {
    const stateAdmin = assignments.find((a) => a.isActive && a.role === 'STATE_ADMIN');
    const lgaAdmin = assignments.find((a) => a.isActive && a.role === 'LGA_ADMIN');

    if (stateAdmin && stateAdmin.stateCode) {
      const stateAssignments = await db
        .select({ userId: userAssignments.userId })
        .from(userAssignments)
        .where(eq(userAssignments.stateCode, stateAdmin.stateCode));
      allowedUserIds = Array.from(new Set(stateAssignments.map((a) => a.userId)));
    } else if (lgaAdmin && lgaAdmin.stateCode && lgaAdmin.lgaCode) {
      const lgaAssignments = await db
        .select({ userId: userAssignments.userId })
        .from(userAssignments)
        .where(
          and(
            eq(userAssignments.stateCode, lgaAdmin.stateCode),
            eq(userAssignments.lgaCode, lgaAdmin.lgaCode)
          )
        );
      allowedUserIds = Array.from(new Set(lgaAssignments.map((a) => a.userId)));
    } else {
      return c.json({ success: true, count: 0, data: [] });
    }

    if (allowedUserIds.length === 0) {
      return c.json({ success: true, count: 0, data: [] });
    }
  }

  // Fetch users from database
  const allUsers = allowedUserIds
    ? await db.select().from(users).where(inArray(users.id, allowedUserIds)).orderBy(users.createdAt)
    : await db.select().from(users).orderBy(users.createdAt);

  const userIds = allUsers.map((u) => u.id);
  const assignmentsList =
    userIds.length > 0
      ? await db.select().from(userAssignments).where(inArray(userAssignments.userId, userIds))
      : [];

  const assignmentMap = new Map<string, typeof assignmentsList[0]>();
  for (const a of assignmentsList) {
    if (a.isActive) {
      assignmentMap.set(a.userId, a);
    } else if (!assignmentMap.has(a.userId)) {
      assignmentMap.set(a.userId, a);
    }
  }

  let filtered = allUsers.map((u) => {
    const a = assignmentMap.get(u.id);
    return {
      id: u.id,
      loginId: u.loginId,
      fullName: u.fullName,
      accountStatus: u.accountStatus,
      mustChangePassword: Boolean(u.mustChangePassword),
      canProvisionUsers: Boolean(u.canProvisionUsers),
      role: a?.role || null,
      stateCode: a?.stateCode || null,
      lgaCode: a?.lgaCode || null,
      wardCode: a?.wardCode || null,
      pollingUnitCode: a?.pollingUnitCode || null,
      createdAt: u.createdAt,
      updatedAt: u.updatedAt,
    };
  });

  if (search) {
    filtered = filtered.filter(
      (u) =>
        u.loginId.toLowerCase().includes(search) ||
        u.fullName.toLowerCase().includes(search)
    );
  }

  if (roleFilter) {
    filtered = filtered.filter((u) => u.role === roleFilter);
  }

  if (statusFilter) {
    filtered = filtered.filter((u) => u.accountStatus.toLowerCase() === statusFilter);
  }

  if (reqState) {
    filtered = filtered.filter((u) => u.stateCode === reqState);
  }

  if (reqLga) {
    filtered = filtered.filter((u) => u.lgaCode === reqLga);
  }

  if (reqWard) {
    filtered = filtered.filter((u) => u.wardCode === reqWard);
  }

  return c.json({
    success: true,
    count: filtered.length,
    data: filtered,
  });
});

/**
 * POST /api/v2/users
 * Provision a new user account with role assignment and initial credentials
 */
usersRouter.post('/', async (c) => {
  const caller = c.get('user');
  const callerAssignments = c.get('assignments');
  const authService = c.get('authService');
  const db = createDb(c.env.DB);

  let body: any;
  try {
    body = await c.req.json();
  } catch {
    return c.json(
      { success: false, error: { code: 'INVALID_REQUEST', message: 'Body must be valid JSON.' } },
      400
    );
  }

  const {
    loginId,
    fullName,
    stateCode,
    lgaCode,
    wardCode,
    pollingUnitCode,
    canProvisionUsers,
    electionId,
  } = body;

  let role = body.role;
  if (role === 'POLLING_UNIT_STAFF' || role === 'polling_unit_staff') role = 'ELECTION_OFFICER';
  if (role === 'WARD_ADMIN' || role === 'ward_admin') role = 'WARD_SUPERVISOR';

  if (!loginId || !fullName || !role) {
    return c.json(
      {
        success: false,
        error: {
          code: 'MISSING_FIELDS',
          message: 'Fields loginId, fullName, and role are required.',
        },
      },
      400
    );
  }

  if (!CANONICAL_ROLES.includes(role as CanonicalRole)) {
    return c.json(
      {
        success: false,
        error: {
          code: 'INVALID_ROLE',
          message: `Role must be one of: ${CANONICAL_ROLES.join(', ')}`,
        },
      },
      400
    );
  }

  // Privilege and boundary validation
  const targetScope = {
    stateCode: stateCode ? stateCode.toUpperCase() : null,
    lgaCode: lgaCode ? String(lgaCode).padStart(2, '0') : null,
    wardCode: wardCode ? String(wardCode).padStart(2, '0') : null,
    pollingUnitCode: pollingUnitCode ? String(pollingUnitCode).padStart(3, '0') : null,
  };

  const check = canProvisionTarget(
    callerAssignments,
    caller.canProvisionUsers,
    role as CanonicalRole,
    targetScope
  );

  if (!check.allowed) {
    await authService.logAudit({
      actorId: caller.id,
      action: 'PROVISION_DENIED',
      entityType: 'user',
      entityId: loginId,
      reason: check.reason,
    });

    return c.json(
      {
        success: false,
        error: {
          code: 'FORBIDDEN_PROVISIONING',
          message: check.reason || 'Not authorized to provision this role in this jurisdiction.',
        },
      },
      403
    );
  }

  // Password handling: generate temporary password if omitted or empty
  const rawPassword = body.password;
  const isAutoPassword = !rawPassword || (typeof rawPassword === 'string' && rawPassword.trim().length === 0);
  const password = isAutoPassword ? generateSecureTemporaryPassword() : rawPassword;

  // Password strength validation
  const strength = validatePasswordStrength(password);
  if (!strength.valid) {
    return c.json(
      {
        success: false,
        error: {
          code: 'WEAK_PASSWORD',
          message: strength.reason || 'Password does not meet complexity requirements.',
        },
      },
      400
    );
  }

  // Check unique loginId
  const [existing] = await db.select().from(users).where(eq(users.loginId, loginId)).limit(1);
  if (existing) {
    return c.json(
      {
        success: false,
        error: {
          code: 'LOGIN_ID_EXISTS',
          message: `A user with loginId "${loginId}" already exists.`,
        },
      },
      409
    );
  }

  // Create user atomically with credentials, role assignment, and audit log
  const newUserId = crypto.randomUUID();
  const assignmentId = crypto.randomUUID();
  const auditId = crypto.randomUUID();
  const now = new Date().toISOString();
  const { hashHex, saltHex, iterations } = await hashPassword(password);

  await db.batch([
    db.insert(users).values({
      id: newUserId,
      loginId,
      fullName,
      accountStatus: 'active',
      mustChangePassword: 1,
      canProvisionUsers: canProvisionUsers ? 1 : 0,
      provisionedBy: caller.id,
      createdAt: now,
      updatedAt: now,
    }),
    db.insert(userCredentials).values({
      userId: newUserId,
      passwordHash: hashHex,
      passwordSalt: saltHex,
      iterations,
      createdAt: now,
      updatedAt: now,
    }),
    db.insert(userAssignments).values({
      id: assignmentId,
      userId: newUserId,
      role: role as CanonicalRole,
      electionId: electionId || null,
      stateCode: targetScope.stateCode,
      lgaCode: targetScope.lgaCode,
      wardCode: targetScope.wardCode,
      pollingUnitCode: targetScope.pollingUnitCode,
      isActive: 1,
      createdBy: caller.id,
      createdAt: now,
    }),
    db.insert(auditEvents).values({
      id: auditId,
      actorId: caller.id,
      action: 'USER_PROVISIONED',
      entityType: 'user',
      entityId: newUserId,
      reason: `Provisioned with role ${role} in scope: ${JSON.stringify(targetScope)}`,
      createdAt: now,
    }),
  ]);

  return c.json(
    {
      success: true,
      message: 'User successfully provisioned.',
      data: {
        id: newUserId,
        loginId,
        fullName,
        role,
        scope: targetScope,
        mustChangePassword: true,
        temporaryPassword: password,
      },
      temporaryPassword: password,
    },
    201
  );
});

/**
 * GET /api/v2/users/:id
 * Retrieve user profile and assignment details
 */
usersRouter.get('/:id', async (c) => {
  const caller = c.get('user');
  const callerAssignments = c.get('assignments');
  const targetId = c.req.param('id');
  const db = createDb(c.env.DB);

  const [targetUser] = await db
    .select()
    .from(users)
    .where(or(eq(users.id, targetId), eq(users.loginId, targetId)))
    .limit(1);

  if (!targetUser) {
    return c.json(
      { success: false, error: { code: 'NOT_FOUND', message: 'User not found.' } },
      404
    );
  }

  const rawAssignments = await db
    .select()
    .from(userAssignments)
    .where(eq(userAssignments.userId, targetUser.id));

  // Authorize viewing
  const isSelf = caller.id === targetUser.id;
  const isSuper = isSuperAdmin(callerAssignments);
  const check = canManageTargetUser(
    callerAssignments as any,
    caller.id,
    rawAssignments as any,
    targetUser
  );

  if (!isSelf && !isSuper && !check.allowed) {
    return c.json(
      {
        success: false,
        error: { code: 'FORBIDDEN', message: check.reason || 'Access denied to this user record.' },
      },
      403
    );
  }

  const activeAssignment = rawAssignments.find((a) => a.isActive) || rawAssignments[0];

  return c.json({
    success: true,
    data: {
      user: {
        id: targetUser.id,
        loginId: targetUser.loginId,
        fullName: targetUser.fullName,
        accountStatus: targetUser.accountStatus,
        mustChangePassword: Boolean(targetUser.mustChangePassword),
        canProvisionUsers: Boolean(targetUser.canProvisionUsers),
        role: activeAssignment?.role || null,
        stateCode: activeAssignment?.stateCode || null,
        lgaCode: activeAssignment?.lgaCode || null,
        wardCode: activeAssignment?.wardCode || null,
        pollingUnitCode: activeAssignment?.pollingUnitCode || null,
        createdAt: targetUser.createdAt,
        updatedAt: targetUser.updatedAt,
      },
      assignments: rawAssignments,
    },
  });
});

/**
 * PATCH /api/v2/users/:id
 * Update user profile attributes (e.g. fullName, canProvisionUsers)
 */
usersRouter.patch('/:id', async (c) => {
  const caller = c.get('user');
  const callerAssignments = c.get('assignments');
  const authService = c.get('authService');
  const targetId = c.req.param('id');
  const db = createDb(c.env.DB);

  let body: any;
  try {
    body = await c.req.json();
  } catch {
    return c.json(
      { success: false, error: { code: 'INVALID_REQUEST', message: 'Body must be valid JSON.' } },
      400
    );
  }

  const [targetUser] = await db
    .select()
    .from(users)
    .where(or(eq(users.id, targetId), eq(users.loginId, targetId)))
    .limit(1);

  if (!targetUser) {
    return c.json(
      { success: false, error: { code: 'NOT_FOUND', message: 'User not found.' } },
      404
    );
  }

  const targetAssignments = await db
    .select()
    .from(userAssignments)
    .where(eq(userAssignments.userId, targetUser.id));

  const check = canManageTargetUser(
    callerAssignments as any,
    caller.id,
    targetAssignments as any,
    targetUser
  );

  if (!check.allowed && caller.id !== targetUser.id) {
    return c.json(
      {
        success: false,
        error: {
          code: 'FORBIDDEN',
          message: check.reason || 'Not authorized to manage this user.',
        },
      },
      403
    );
  }

  const updateFields: any = { updatedAt: sql`(datetime('now'))` };
  if (body.fullName !== undefined) updateFields.fullName = body.fullName;
  if (body.canProvisionUsers !== undefined) {
    if (!isSuperAdmin(callerAssignments) && !caller.canProvisionUsers) {
      return c.json(
        {
          success: false,
          error: { code: 'FORBIDDEN', message: 'Caller cannot grant provisioning power.' },
        },
        403
      );
    }
    updateFields.canProvisionUsers = body.canProvisionUsers ? 1 : 0;
  }

  await db.update(users).set(updateFields).where(eq(users.id, targetUser.id));

  await authService.logAudit({
    actorId: caller.id,
    action: 'USER_PROFILE_UPDATED',
    entityType: 'user',
    entityId: targetUser.id,
    reason: `Profile updated by ${caller.loginId}`,
  });

  return c.json({
    success: true,
    message: 'User profile updated.',
    data: {
      id: targetUser.id,
      fullName: updateFields.fullName ?? targetUser.fullName,
      canProvisionUsers:
        updateFields.canProvisionUsers !== undefined
          ? Boolean(updateFields.canProvisionUsers)
          : Boolean(targetUser.canProvisionUsers),
    },
  });
});

/**
 * PATCH /api/v2/users/:id/status
 * Enable, disable, suspend, deactivate or lock user accounts
 */
usersRouter.patch('/:id/status', async (c) => {
  const caller = c.get('user');
  const callerAssignments = c.get('assignments');
  const authService = c.get('authService');
  const targetId = c.req.param('id');
  const db = createDb(c.env.DB);

  let body: any;
  try {
    body = await c.req.json();
  } catch {
    return c.json(
      { success: false, error: { code: 'INVALID_REQUEST', message: 'Body must be valid JSON.' } },
      400
    );
  }

  const status = (body.status || body.accountStatus)?.toString().toLowerCase();
  const reason = body.reason;

  if (
    !status ||
    !['active', 'disabled', 'locked', 'suspended', 'deactivated', 'pending'].includes(status)
  ) {
    return c.json(
      {
        success: false,
        error: {
          code: 'INVALID_STATUS',
          message: 'Status must be one of: active, suspended, deactivated, disabled, pending, locked.',
        },
      },
      400
    );
  }

  const [targetUser] = await db
    .select()
    .from(users)
    .where(or(eq(users.id, targetId), eq(users.loginId, targetId)))
    .limit(1);

  if (!targetUser) {
    return c.json(
      { success: false, error: { code: 'NOT_FOUND', message: 'User not found.' } },
      404
    );
  }

  // Cannot modify own account status
  if (caller.id === targetUser.id) {
    return c.json(
      {
        success: false,
        error: {
          code: 'CANNOT_MODIFY_SELF',
          message: 'You cannot alter your own account operational status.',
        },
      },
      400
    );
  }

  const targetAssignments = await db
    .select()
    .from(userAssignments)
    .where(eq(userAssignments.userId, targetUser.id));

  const check = canManageTargetUser(
    callerAssignments as any,
    caller.id,
    targetAssignments as any,
    targetUser
  );

  if (!check.allowed) {
    return c.json(
      {
        success: false,
        error: {
          code: 'FORBIDDEN',
          message: check.reason || 'Not authorized to change status of this user.',
        },
      },
      403
    );
  }

  await db
    .update(users)
    .set({
      accountStatus: status,
      updatedAt: sql`(datetime('now'))`,
    })
    .where(eq(users.id, targetUser.id));

  // If account is suspended or disabled/deactivated, immediately invalidate all active sessions in D1 and KV
  if (status !== 'active') {
    const activeSessions = await db
      .select()
      .from(userSessions)
      .where(and(eq(userSessions.userId, targetUser.id), eq(userSessions.isRevoked, 0)));

    if (activeSessions.length > 0) {
      await db
        .update(userSessions)
        .set({ isRevoked: 1 })
        .where(eq(userSessions.userId, targetUser.id));

      if (c.env?.SESSIONS && typeof c.env.SESSIONS.delete === 'function') {
        for (const s of activeSessions) {
          try {
            await c.env.SESSIONS.delete(`session:${s.tokenHash}`);
          } catch (_) {}
        }
      }
    }
  }

  let action = 'USER_STATUS_UPDATED';
  if (status === 'suspended') {
    action = 'ACCOUNT_SUSPENDED';
  } else if (
    status === 'active' &&
    (targetUser.accountStatus === 'suspended' ||
      targetUser.accountStatus === 'deactivated' ||
      targetUser.accountStatus === 'disabled')
  ) {
    action = 'ACCOUNT_REACTIVATED';
  } else if (status === 'deactivated' || status === 'disabled') {
    action = 'ACCOUNT_DEACTIVATED';
  }

  await authService.logAudit({
    actorId: caller.id,
    action,
    entityType: 'user',
    entityId: targetUser.id,
    beforeJson: JSON.stringify({ accountStatus: targetUser.accountStatus }),
    afterJson: JSON.stringify({ accountStatus: status }),
    reason: reason || `Updated to ${status} by ${caller.loginId}`,
  });

  return c.json({
    success: true,
    message: `User status changed to ${status}.`,
    data: {
      userId: targetUser.id,
      loginId: targetUser.loginId,
      status,
    },
  });
});

/**
 * POST /api/v2/users/:id/reset-password
 * Issue an administrator-controlled password reset and revoke all sessions
 */
usersRouter.post('/:id/reset-password', async (c) => {
  const caller = c.get('user');
  const callerAssignments = c.get('assignments');
  const authService = c.get('authService');
  const targetId = c.req.param('id');
  const db = createDb(c.env.DB);

  let body: any = {};
  try {
    body = await c.req.json();
  } catch {}

  const [targetUser] = await db
    .select()
    .from(users)
    .where(or(eq(users.id, targetId), eq(users.loginId, targetId)))
    .limit(1);

  if (!targetUser) {
    return c.json(
      { success: false, error: { code: 'NOT_FOUND', message: 'User not found.' } },
      404
    );
  }

  const targetAssignments = await db
    .select()
    .from(userAssignments)
    .where(eq(userAssignments.userId, targetUser.id));

  const check = canManageTargetUser(
    callerAssignments as any,
    caller.id,
    targetAssignments as any,
    targetUser
  );

  if (!check.allowed) {
    return c.json(
      {
        success: false,
        error: {
          code: 'FORBIDDEN',
          message: check.reason || 'Not authorized to reset password for this user.',
        },
      },
      403
    );
  }

  const rawPassword = body.newPassword || body.password || body.temporaryPassword;
  const isAuto = !rawPassword || (typeof rawPassword === 'string' && rawPassword.trim().length === 0);
  const newPassword = isAuto ? generateSecureTemporaryPassword() : rawPassword;

  const strength = validatePasswordStrength(newPassword);
  if (!strength.valid) {
    return c.json(
      {
        success: false,
        error: {
          code: 'WEAK_PASSWORD',
          message: strength.reason || 'Password does not meet complexity requirements.',
        },
      },
      400
    );
  }

  const { hashHex, saltHex, iterations } = await hashPassword(newPassword);
  const now = new Date().toISOString();

  const [existingCred] = await db
    .select()
    .from(userCredentials)
    .where(eq(userCredentials.userId, targetUser.id))
    .limit(1);

  if (existingCred) {
    await db
      .update(userCredentials)
      .set({
        passwordHash: hashHex,
        passwordSalt: saltHex,
        iterations,
        updatedAt: now,
      })
      .where(eq(userCredentials.userId, targetUser.id));
  } else {
    await db.insert(userCredentials).values({
      userId: targetUser.id,
      passwordHash: hashHex,
      passwordSalt: saltHex,
      iterations,
      createdAt: now,
      updatedAt: now,
    });
  }

  await db
    .update(users)
    .set({
      mustChangePassword: 1,
      updatedAt: sql`(datetime('now'))`,
    })
    .where(eq(users.id, targetUser.id));

  const activeSessions = await db
    .select()
    .from(userSessions)
    .where(and(eq(userSessions.userId, targetUser.id), eq(userSessions.isRevoked, 0)));

  if (activeSessions.length > 0) {
    await db
      .update(userSessions)
      .set({ isRevoked: 1 })
      .where(eq(userSessions.userId, targetUser.id));

    if (c.env?.SESSIONS && typeof c.env.SESSIONS.delete === 'function') {
      for (const s of activeSessions) {
        try {
          await c.env.SESSIONS.delete(`session:${s.tokenHash}`);
        } catch (_) {}
      }
    }
  }

  await authService.logAudit({
    actorId: caller.id,
    action: 'PASSWORD_RESET_ADMIN',
    entityType: 'user',
    entityId: targetUser.id,
    reason: `Temporary password issued by ${caller.loginId}; must change on next login.`,
  });

  return c.json({
    success: true,
    message: 'Temporary password issued successfully.',
    data: {
      userId: targetUser.id,
      loginId: targetUser.loginId,
      mustChangePassword: true,
      temporaryPassword: newPassword,
    },
    temporaryPassword: newPassword,
  });
});

/**
 * POST /api/v2/users/:id/sessions/revoke
 * Invalidate all active sessions for a target user across D1 and KV
 */
usersRouter.post('/:id/sessions/revoke', async (c) => {
  const caller = c.get('user');
  const callerAssignments = c.get('assignments');
  const authService = c.get('authService');
  const targetId = c.req.param('id');
  const db = createDb(c.env.DB);

  const [targetUser] = await db
    .select()
    .from(users)
    .where(or(eq(users.id, targetId), eq(users.loginId, targetId)))
    .limit(1);

  if (!targetUser) {
    return c.json(
      { success: false, error: { code: 'NOT_FOUND', message: 'User not found.' } },
      404
    );
  }

  const targetAssignments = await db
    .select()
    .from(userAssignments)
    .where(eq(userAssignments.userId, targetUser.id));

  const check = canManageTargetUser(
    callerAssignments as any,
    caller.id,
    targetAssignments as any,
    targetUser
  );

  if (!check.allowed && caller.id !== targetUser.id) {
    return c.json(
      {
        success: false,
        error: {
          code: 'FORBIDDEN',
          message: check.reason || 'Not authorized to revoke sessions for this user.',
        },
      },
      403
    );
  }

  const activeSessions = await db
    .select()
    .from(userSessions)
    .where(and(eq(userSessions.userId, targetUser.id), eq(userSessions.isRevoked, 0)));

  if (activeSessions.length > 0) {
    await db
      .update(userSessions)
      .set({ isRevoked: 1 })
      .where(eq(userSessions.userId, targetUser.id));

    if (c.env?.SESSIONS && typeof c.env.SESSIONS.delete === 'function') {
      for (const s of activeSessions) {
        try {
          await c.env.SESSIONS.delete(`session:${s.tokenHash}`);
        } catch (_) {}
      }
    }
  }

  await authService.logAudit({
    actorId: caller.id,
    action: 'USER_SESSIONS_REVOKED',
    entityType: 'user',
    entityId: targetUser.id,
    reason: `All active sessions revoked by ${caller.loginId}`,
  });

  return c.json({
    success: true,
    message: `Revoked ${activeSessions.length} active session(s).`,
    data: {
      userId: targetUser.id,
      revokedCount: activeSessions.length,
    },
  });
});

/**
 * GET /api/v2/users/:id/audit
 * Query audit event trail for a target user
 */
usersRouter.get('/:id/audit', async (c) => {
  const caller = c.get('user');
  const callerAssignments = c.get('assignments');
  const targetId = c.req.param('id');
  const db = createDb(c.env.DB);

  const [targetUser] = await db
    .select()
    .from(users)
    .where(or(eq(users.id, targetId), eq(users.loginId, targetId)))
    .limit(1);

  if (!targetUser) {
    return c.json(
      { success: false, error: { code: 'NOT_FOUND', message: 'User not found.' } },
      404
    );
  }

  const targetAssignments = await db
    .select()
    .from(userAssignments)
    .where(eq(userAssignments.userId, targetUser.id));

  const check = canManageTargetUser(
    callerAssignments as any,
    caller.id,
    targetAssignments as any,
    targetUser
  );

  if (!check.allowed && caller.id !== targetUser.id) {
    return c.json(
      {
        success: false,
        error: {
          code: 'FORBIDDEN',
          message: check.reason || 'Not authorized to view audit history for this user.',
        },
      },
      403
    );
  }

  const logs = await db
    .select()
    .from(auditEvents)
    .where(or(eq(auditEvents.entityId, targetUser.id), eq(auditEvents.actorId, targetUser.id)))
    .orderBy(desc(auditEvents.createdAt))
    .limit(50);

  return c.json({
    success: true,
    count: logs.length,
    data: logs,
  });
});
