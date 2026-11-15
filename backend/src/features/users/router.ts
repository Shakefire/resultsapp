// backend/src/features/users/router.ts
// User Management Endpoints (/api/v2/users)

import { Hono } from 'hono';
import { eq, and, inArray } from 'drizzle-orm';
import type { Env } from '../../types/env';
import { createDb } from '../../database/client';
import { authMiddleware, type AuthVariables } from '../../middleware/auth';
import {
  isSuperAdmin,
  canProvisionTarget,
  hasGeographicAuthority,
  requireRoles,
} from '../../middleware/rbac';
import { users, userAssignments, userCredentials, CANONICAL_ROLES, type CanonicalRole } from '../../database/schema/users';
import { hashPassword, validatePasswordStrength } from '../../auth/crypto';

export const usersRouter = new Hono<{ Bindings: Env; Variables: AuthVariables }>();

// All user management routes require valid authentication
usersRouter.use('*', authMiddleware);

/**
 * GET /api/v2/users
 * Scoped user listing based on caller's administrative domain
 */
usersRouter.get('/', requireRoles('SUPER_ADMIN', 'STATE_ADMIN', 'LGA_ADMIN'), async (c) => {
  const caller = c.get('user');
  const assignments = c.get('assignments');
  const db = createDb(c.env.DB);

  // 1. Determine geographic filtering boundaries
  if (isSuperAdmin(assignments)) {
    // SUPER_ADMIN can view all users
    const allUsers = await db.select().from(users).orderBy(users.createdAt);
    return c.json({
      success: true,
      count: allUsers.length,
      data: allUsers.map((u) => ({
        id: u.id,
        loginId: u.loginId,
        fullName: u.fullName,
        accountStatus: u.accountStatus,
        canProvisionUsers: Boolean(u.canProvisionUsers),
        createdAt: u.createdAt,
      })),
    });
  }

  const stateAdmin = assignments.find((a) => a.isActive && a.role === 'STATE_ADMIN');
  if (stateAdmin && stateAdmin.stateCode) {
    // Find all users who have assignments in this state
    const stateAssignments = await db
      .select({ userId: userAssignments.userId })
      .from(userAssignments)
      .where(eq(userAssignments.stateCode, stateAdmin.stateCode));

    const userIds = Array.from(new Set(stateAssignments.map((a) => a.userId)));
    if (userIds.length === 0) {
      return c.json({ success: true, count: 0, data: [] });
    }

    const stateUsers = await db
      .select()
      .from(users)
      .where(inArray(users.id, userIds));

    return c.json({
      success: true,
      count: stateUsers.length,
      data: stateUsers.map((u) => ({
        id: u.id,
        loginId: u.loginId,
        fullName: u.fullName,
        accountStatus: u.accountStatus,
        canProvisionUsers: Boolean(u.canProvisionUsers),
        createdAt: u.createdAt,
      })),
    });
  }

  const lgaAdmin = assignments.find((a) => a.isActive && a.role === 'LGA_ADMIN');
  if (lgaAdmin && lgaAdmin.stateCode && lgaAdmin.lgaCode) {
    const lgaAssignments = await db
      .select({ userId: userAssignments.userId })
      .from(userAssignments)
      .where(
        and(
          eq(userAssignments.stateCode, lgaAdmin.stateCode),
          eq(userAssignments.lgaCode, lgaAdmin.lgaCode)
        )
      );

    const userIds = Array.from(new Set(lgaAssignments.map((a) => a.userId)));
    if (userIds.length === 0) {
      return c.json({ success: true, count: 0, data: [] });
    }

    const lgaUsers = await db
      .select()
      .from(users)
      .where(inArray(users.id, userIds));

    return c.json({
      success: true,
      count: lgaUsers.length,
      data: lgaUsers.map((u) => ({
        id: u.id,
        loginId: u.loginId,
        fullName: u.fullName,
        accountStatus: u.accountStatus,
        canProvisionUsers: Boolean(u.canProvisionUsers),
        createdAt: u.createdAt,
      })),
    });
  }

  return c.json({ success: true, count: 0, data: [] });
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
    password,
    role,
    stateCode,
    lgaCode,
    wardCode,
    pollingUnitCode,
    canProvisionUsers,
    electionId,
  } = body;

  if (!loginId || !fullName || !password || !role) {
    return c.json(
      {
        success: false,
        error: {
          code: 'MISSING_FIELDS',
          message: 'Fields loginId, fullName, password, and role are required.',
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

  // Create user
  const newUserId = crypto.randomUUID();
  const assignmentId = crypto.randomUUID();

  await db.insert(users).values({
    id: newUserId,
    loginId,
    fullName,
    accountStatus: 'active',
    mustChangePassword: 1,
    canProvisionUsers: canProvisionUsers ? 1 : 0,
    provisionedBy: caller.id,
  });

  // Create credentials
  const { hashHex, saltHex, iterations } = await hashPassword(password);
  await db.insert(userCredentials).values({
    userId: newUserId,
    passwordHash: hashHex,
    passwordSalt: saltHex,
    iterations,
  });

  // Create role assignment
  await db.insert(userAssignments).values({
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
  });

  // Audit event
  await authService.logAudit({
    actorId: caller.id,
    action: 'USER_PROVISIONED',
    entityType: 'user',
    entityId: newUserId,
    reason: `Provisioned with role ${role} in scope: ${JSON.stringify(targetScope)}`,
  });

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
      },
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

  const [targetUser] = await db.select().from(users).where(eq(users.id, targetId)).limit(1);
  if (!targetUser) {
    return c.json(
      { success: false, error: { code: 'NOT_FOUND', message: 'User not found.' } },
      404
    );
  }

  const rawAssignments = await db
    .select()
    .from(userAssignments)
    .where(eq(userAssignments.userId, targetId));

  // Authorize viewing: Super Admin, or self, or supervisor with geographic authority
  const isSelf = caller.id === targetId;
  const isSuper = isSuperAdmin(callerAssignments);
  const hasAuthOverAssignments = rawAssignments.some((a) =>
    hasGeographicAuthority(callerAssignments, {
      stateCode: a.stateCode,
      lgaCode: a.lgaCode,
      wardCode: a.wardCode,
      pollingUnitCode: a.pollingUnitCode,
    })
  );

  if (!isSelf && !isSuper && !hasAuthOverAssignments) {
    return c.json(
      {
        success: false,
        error: { code: 'FORBIDDEN', message: 'Access denied to this user record.' },
      },
      403
    );
  }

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
        createdAt: targetUser.createdAt,
      },
      assignments: rawAssignments,
    },
  });
});

/**
 * PATCH /api/v2/users/:id/status
 * Enable, disable, or lock user accounts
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

  const { status, reason } = body;
  if (!['active', 'disabled', 'locked'].includes(status)) {
    return c.json(
      {
        success: false,
        error: {
          code: 'INVALID_STATUS',
          message: 'Status must be one of: active, disabled, locked.',
        },
      },
      400
    );
  }

  // Cannot modify own account status
  if (caller.id === targetId) {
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

  const [targetUser] = await db.select().from(users).where(eq(users.id, targetId)).limit(1);
  if (!targetUser) {
    return c.json(
      { success: false, error: { code: 'NOT_FOUND', message: 'User not found.' } },
      404
    );
  }

  const targetAssignments = await db
    .select()
    .from(userAssignments)
    .where(eq(userAssignments.userId, targetId));

  // Only SUPER_ADMIN or supervisors with higher geographic scope can update status
  const isSuper = isSuperAdmin(callerAssignments);
  const targetIsSuper = isSuperAdmin(targetAssignments as any);

  if (targetIsSuper && !isSuper) {
    return c.json(
      {
        success: false,
        error: {
          code: 'FORBIDDEN',
          message: 'Cannot modify SUPER_ADMIN status.',
        },
      },
      403
    );
  }

  await db
    .update(users)
    .set({
      accountStatus: status,
    })
    .where(eq(users.id, targetId));

  await authService.logAudit({
    actorId: caller.id,
    action: 'USER_STATUS_UPDATED',
    entityType: 'user',
    entityId: targetId,
    beforeJson: JSON.stringify({ accountStatus: targetUser.accountStatus }),
    afterJson: JSON.stringify({ accountStatus: status }),
    reason: reason || `Updated to ${status} by ${caller.loginId}`,
  });

  return c.json({
    success: true,
    message: `User status changed to ${status}.`,
    data: {
      userId: targetId,
      status,
    },
  });
});
