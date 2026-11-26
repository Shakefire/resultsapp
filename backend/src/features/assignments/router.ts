// backend/src/features/assignments/router.ts
// Multi-Assignment Duty Management Endpoints (/api/v2/assignments)

import { Hono } from 'hono';
import { eq, and, isNull } from 'drizzle-orm';
import type { Env } from '../../types/env';
import { createDb } from '../../database/client';
import { authMiddleware, type AuthVariables } from '../../middleware/auth';
import { isSuperAdmin, hasGeographicAuthority, canProvisionTarget } from '../../middleware/rbac';
import { userAssignments, users, CANONICAL_ROLES, type CanonicalRole } from '../../database/schema/users';
import { auditEvents } from '../../database/schema/audit';
import { elections } from '../../database/schema/elections';
import { states, lgas, wards, pollingUnits } from '../../database/schema/geography';

export const assignmentsRouter = new Hono<{ Bindings: Env; Variables: AuthVariables }>();

assignmentsRouter.use('*', authMiddleware);

/**
 * GET /api/v2/assignments
 * Query user duty assignments within caller's jurisdictional boundary
 */
assignmentsRouter.get('/', async (c) => {
  const caller = c.get('user');
  const callerAssignments = c.get('assignments');
  const db = createDb(c.env.DB);

  const queryUserId = c.req.query('userId');
  const activeQuery = c.req.query('active');
  const activeFilter = activeQuery !== undefined ? eq(userAssignments.isActive, activeQuery === 'true' ? 1 : 0) : undefined;

  // If querying own assignments, always permitted
  if (queryUserId && queryUserId === caller.id) {
    const conditions = [eq(userAssignments.userId, caller.id)];
    if (activeFilter) conditions.push(activeFilter);

    const records = await db
      .select()
      .from(userAssignments)
      .where(and(...conditions))
      .orderBy(userAssignments.createdAt);
    return c.json({ success: true, count: records.length, data: records });
  }

  // SUPER_ADMIN can query any assignments
  if (isSuperAdmin(callerAssignments)) {
    const conditions = [];
    if (queryUserId) conditions.push(eq(userAssignments.userId, queryUserId));
    if (activeFilter) conditions.push(activeFilter);

    const records = await db
      .select()
      .from(userAssignments)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(userAssignments.createdAt);
    return c.json({ success: true, count: records.length, data: records });
  }

  // State Admin or LGA Admin: return assignments within scope
  const stateAdmin = callerAssignments.find((a) => a.isActive && a.role === 'STATE_ADMIN');
  if (stateAdmin && stateAdmin.stateCode) {
    const conditions = [eq(userAssignments.stateCode, stateAdmin.stateCode)];
    if (queryUserId) {
      conditions.push(eq(userAssignments.userId, queryUserId));
    }
    if (activeFilter) conditions.push(activeFilter);

    const records = await db
      .select()
      .from(userAssignments)
      .where(and(...conditions))
      .orderBy(userAssignments.createdAt);
    return c.json({ success: true, count: records.length, data: records });
  }

  const lgaAdmin = callerAssignments.find((a) => a.isActive && a.role === 'LGA_ADMIN');
  if (lgaAdmin && lgaAdmin.stateCode && lgaAdmin.lgaCode) {
    const conditions = [
      eq(userAssignments.stateCode, lgaAdmin.stateCode),
      eq(userAssignments.lgaCode, lgaAdmin.lgaCode),
    ];
    if (queryUserId) {
      conditions.push(eq(userAssignments.userId, queryUserId));
    }
    if (activeFilter) conditions.push(activeFilter);

    const records = await db
      .select()
      .from(userAssignments)
      .where(and(...conditions))
      .orderBy(userAssignments.createdAt);
    return c.json({ success: true, count: records.length, data: records });
  }

  // Non-admins can only see their own assignments
  const conditions = [eq(userAssignments.userId, caller.id)];
  if (activeFilter) conditions.push(activeFilter);

  const records = await db
    .select()
    .from(userAssignments)
    .where(and(...conditions))
    .orderBy(userAssignments.createdAt);
  return c.json({ success: true, count: records.length, data: records });
});

/**
 * POST /api/v2/assignments
 * Assign a new role or duty jurisdiction to an existing user
 */
assignmentsRouter.post('/', async (c) => {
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

  const { userId, role: rawRole, electionId, stateCode, lgaCode, wardCode, pollingUnitCode } = body;

  let role = rawRole;
  if (role === 'POLLING_UNIT_STAFF' || role === 'polling_unit_staff') role = 'ELECTION_OFFICER';
  if (role === 'WARD_ADMIN' || role === 'ward_admin') role = 'WARD_SUPERVISOR';

  if (!userId || !role) {
    return c.json(
      {
        success: false,
        error: { code: 'MISSING_FIELDS', message: 'Fields userId and role are required.' },
      },
      400
    );
  }

  if (!CANONICAL_ROLES.includes(role as CanonicalRole)) {
    return c.json(
      {
        success: false,
        error: { code: 'INVALID_ROLE', message: `Role must be one of: ${CANONICAL_ROLES.join(', ')}` },
      },
      400
    );
  }

  const targetScope = {
    stateCode: stateCode ? stateCode.toUpperCase() : null,
    lgaCode: lgaCode ? String(lgaCode).padStart(2, '0') : null,
    wardCode: wardCode ? String(wardCode).padStart(2, '0') : null,
    pollingUnitCode: pollingUnitCode ? String(pollingUnitCode).padStart(3, '0') : null,
  };

  // 1. Role-to-Geographic Scope Consistency Check
  if (role === 'SUPER_ADMIN') {
    if (targetScope.stateCode || targetScope.lgaCode || targetScope.wardCode || targetScope.pollingUnitCode) {
      return c.json(
        {
          success: false,
          error: {
            code: 'INVALID_SCOPE_FOR_ROLE',
            message: 'SUPER_ADMIN assignments must have a national scope with no state, LGA, ward, or polling unit specified.',
          },
        },
        400
      );
    }
  } else if (role === 'STATE_ADMIN') {
    if (!targetScope.stateCode || targetScope.lgaCode || targetScope.wardCode || targetScope.pollingUnitCode) {
      return c.json(
        {
          success: false,
          error: {
            code: 'INVALID_SCOPE_FOR_ROLE',
            message: 'STATE_ADMIN assignments require stateCode only. LGA, ward, and polling unit must not be specified.',
          },
        },
        400
      );
    }
  } else if (role === 'LGA_ADMIN') {
    if (!targetScope.stateCode || !targetScope.lgaCode || targetScope.wardCode || targetScope.pollingUnitCode) {
      return c.json(
        {
          success: false,
          error: {
            code: 'INVALID_SCOPE_FOR_ROLE',
            message: 'LGA_ADMIN assignments require stateCode and lgaCode only. Ward and polling unit must not be specified.',
          },
        },
        400
      );
    }
  } else if (role === 'WARD_SUPERVISOR') {
    if (!targetScope.stateCode || !targetScope.lgaCode || !targetScope.wardCode || targetScope.pollingUnitCode) {
      return c.json(
        {
          success: false,
          error: {
            code: 'INVALID_SCOPE_FOR_ROLE',
            message: 'WARD_SUPERVISOR assignments require stateCode, lgaCode, and wardCode. Polling unit must not be specified.',
          },
        },
        400
      );
    }
  } else if (role === 'ELECTION_OFFICER') {
    if (!targetScope.stateCode || !targetScope.lgaCode || !targetScope.wardCode || !targetScope.pollingUnitCode) {
      return c.json(
        {
          success: false,
          error: {
            code: 'INVALID_SCOPE_FOR_ROLE',
            message: 'ELECTION_OFFICER assignments require full hierarchy: stateCode, lgaCode, wardCode, and pollingUnitCode.',
          },
        },
        400
      );
    }
  }

  // 2. Validate existence of election if specified
  if (electionId) {
    const [elec] = await db
      .select()
      .from(elections)
      .where(eq(elections.id, electionId))
      .limit(1);

    if (!elec) {
      return c.json(
        {
          success: false,
          error: { code: 'NOT_FOUND', message: `Election "${electionId}" does not exist.` },
        },
        404
      );
    }
  }

  // 3. Verify Geographic Entity Existence in Master Geography Hierarchy
  if (targetScope.stateCode) {
    const [st] = await db.select().from(states).where(eq(states.code, targetScope.stateCode)).limit(1);
    if (!st) {
      return c.json(
        { success: false, error: { code: 'INVALID_GEOGRAPHY', message: `State "${targetScope.stateCode}" does not exist in master geography.` } },
        400
      );
    }
  }

  if (targetScope.lgaCode && targetScope.stateCode) {
    const [lg] = await db
      .select()
      .from(lgas)
      .where(and(eq(lgas.stateCode, targetScope.stateCode), eq(lgas.code, targetScope.lgaCode)))
      .limit(1);
    if (!lg) {
      return c.json(
        { success: false, error: { code: 'INVALID_GEOGRAPHY', message: `LGA "${targetScope.lgaCode}" does not exist in State "${targetScope.stateCode}".` } },
        400
      );
    }
  }

  if (targetScope.wardCode && targetScope.lgaCode && targetScope.stateCode) {
    const [wd] = await db
      .select()
      .from(wards)
      .where(
        and(
          eq(wards.stateCode, targetScope.stateCode),
          eq(wards.lgaCode, targetScope.lgaCode),
          eq(wards.code, targetScope.wardCode)
        )
      )
      .limit(1);
    if (!wd) {
      return c.json(
        { success: false, error: { code: 'INVALID_GEOGRAPHY', message: `Ward "${targetScope.wardCode}" does not exist in LGA "${targetScope.lgaCode}", State "${targetScope.stateCode}".` } },
        400
      );
    }
  }

  if (targetScope.pollingUnitCode && targetScope.wardCode && targetScope.lgaCode && targetScope.stateCode) {
    const [pu] = await db
      .select()
      .from(pollingUnits)
      .where(
        and(
          eq(pollingUnits.stateCode, targetScope.stateCode),
          eq(pollingUnits.lgaCode, targetScope.lgaCode),
          eq(pollingUnits.wardCode, targetScope.wardCode),
          eq(pollingUnits.code, targetScope.pollingUnitCode)
        )
      )
      .limit(1);
    if (!pu) {
      return c.json(
        { success: false, error: { code: 'INVALID_GEOGRAPHY', message: `Polling Unit "${targetScope.pollingUnitCode}" does not exist in Ward "${targetScope.wardCode}".` } },
        400
      );
    }
  }

  // 4. Verify Authorization Boundaries
  const check = canProvisionTarget(
    callerAssignments,
    caller.canProvisionUsers,
    role as CanonicalRole,
    targetScope
  );

  if (!check.allowed) {
    return c.json(
      {
        success: false,
        error: {
          code: 'FORBIDDEN_ASSIGNMENT',
          message: check.reason || 'You do not have permission to assign this duty.',
        },
      },
      403
    );
  }

  // 5. Verify target user exists
  const [targetUser] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!targetUser) {
    return c.json(
      { success: false, error: { code: 'NOT_FOUND', message: 'Target user does not exist.' } },
      404
    );
  }

  // 6. Check for duplicate active assignment
  const duplicateConditions = [
    eq(userAssignments.userId, userId),
    eq(userAssignments.role, role as CanonicalRole),
    eq(userAssignments.isActive, 1),
  ];
  if (targetScope.stateCode) {
    duplicateConditions.push(eq(userAssignments.stateCode, targetScope.stateCode));
  } else {
    duplicateConditions.push(isNull(userAssignments.stateCode));
  }
  if (targetScope.lgaCode) {
    duplicateConditions.push(eq(userAssignments.lgaCode, targetScope.lgaCode));
  } else {
    duplicateConditions.push(isNull(userAssignments.lgaCode));
  }
  if (targetScope.wardCode) {
    duplicateConditions.push(eq(userAssignments.wardCode, targetScope.wardCode));
  } else {
    duplicateConditions.push(isNull(userAssignments.wardCode));
  }
  if (targetScope.pollingUnitCode) {
    duplicateConditions.push(eq(userAssignments.pollingUnitCode, targetScope.pollingUnitCode));
  } else {
    duplicateConditions.push(isNull(userAssignments.pollingUnitCode));
  }

  const [existingDuplicate] = await db
    .select()
    .from(userAssignments)
    .where(and(...duplicateConditions))
    .limit(1);

  if (existingDuplicate) {
    return c.json(
      {
        success: false,
        error: {
          code: 'DUPLICATE_ACTIVE_ASSIGNMENT',
          message: `User already holds an active ${role} assignment for this jurisdiction.`,
        },
      },
      409
    );
  }

  const assignmentId = crypto.randomUUID();
  const auditId = crypto.randomUUID();
  const now = new Date().toISOString();

  await db.batch([
    db.insert(userAssignments).values({
      id: assignmentId,
      userId,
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
      action: 'DUTY_ASSIGNED',
      entityType: 'user_assignment',
      entityId: assignmentId,
      reason: `Assigned role ${role} to user ${userId} in scope ${JSON.stringify(targetScope)}`,
      createdAt: now,
    }),
  ]);

  return c.json(
    {
      success: true,
      message: 'Duty assignment created successfully.',
      data: {
        id: assignmentId,
        userId,
        role,
        electionId: electionId || null,
        scope: targetScope,
        isActive: true,
      },
    },
    201
  );
});

/**
 * PATCH /api/v2/assignments/:id
 * Update an existing duty assignment (e.g. toggle active state)
 */
assignmentsRouter.patch('/:id', async (c) => {
  const caller = c.get('user');
  const callerAssignments = c.get('assignments');
  const authService = c.get('authService');
  const assignmentId = c.req.param('id');
  const db = createDb(c.env.DB);

  const [existing] = await db
    .select()
    .from(userAssignments)
    .where(eq(userAssignments.id, assignmentId))
    .limit(1);

  if (!existing) {
    return c.json(
      { success: false, error: { code: 'NOT_FOUND', message: 'Assignment not found.' } },
      404
    );
  }

  const hasAuth = hasGeographicAuthority(callerAssignments, {
    stateCode: existing.stateCode,
    lgaCode: existing.lgaCode,
    wardCode: existing.wardCode,
    pollingUnitCode: existing.pollingUnitCode,
  });

  if (!hasAuth && !isSuperAdmin(callerAssignments)) {
    return c.json(
      {
        success: false,
        error: { code: 'FORBIDDEN', message: 'Not authorized to update this duty assignment.' },
      },
      403
    );
  }

  let body: any;
  try {
    body = await c.req.json();
  } catch {
    return c.json(
      { success: false, error: { code: 'INVALID_REQUEST', message: 'Body must be valid JSON.' } },
      400
    );
  }

  const { isActive } = body;
  const updates: Record<string, any> = {};

  if (isActive !== undefined) {
    updates.isActive = isActive ? 1 : 0;
  }

  if (Object.keys(updates).length === 0) {
    return c.json(
      { success: false, error: { code: 'NO_UPDATES', message: 'No valid update fields provided.' } },
      400
    );
  }

  const auditId = crypto.randomUUID();
  const now = new Date().toISOString();

  await db.batch([
    db.update(userAssignments).set(updates).where(eq(userAssignments.id, assignmentId)),
    db.insert(auditEvents).values({
      id: auditId,
      actorId: caller.id,
      action: 'DUTY_ASSIGNMENT_UPDATED',
      entityType: 'user_assignment',
      entityId: assignmentId,
      reason: `Updated assignment fields: ${Object.keys(updates).join(', ')}`,
      beforeJson: JSON.stringify(existing),
      afterJson: JSON.stringify({ ...existing, ...updates }),
      createdAt: now,
    }),
  ]);

  const [updated] = await db
    .select()
    .from(userAssignments)
    .where(eq(userAssignments.id, assignmentId))
    .limit(1);

  return c.json({
    success: true,
    message: 'Duty assignment updated successfully.',
    data: updated,
  });
});

/**
 * DELETE /api/v2/assignments/:id
 * Deactivate a duty assignment
 */
assignmentsRouter.delete('/:id', async (c) => {
  const caller = c.get('user');
  const callerAssignments = c.get('assignments');
  const authService = c.get('authService');
  const assignmentId = c.req.param('id');
  const db = createDb(c.env.DB);

  const [assignment] = await db
    .select()
    .from(userAssignments)
    .where(eq(userAssignments.id, assignmentId))
    .limit(1);

  if (!assignment) {
    return c.json(
      { success: false, error: { code: 'NOT_FOUND', message: 'Assignment not found.' } },
      404
    );
  }

  // Check authority
  const hasAuth = hasGeographicAuthority(callerAssignments, {
    stateCode: assignment.stateCode,
    lgaCode: assignment.lgaCode,
    wardCode: assignment.wardCode,
    pollingUnitCode: assignment.pollingUnitCode,
  });

  if (!hasAuth && !isSuperAdmin(callerAssignments)) {
    return c.json(
      {
        success: false,
        error: { code: 'FORBIDDEN', message: 'Not authorized to deactivate this assignment.' },
      },
      403
    );
  }

  const permanent = c.req.query('permanent') === 'true';
  const auditId = crypto.randomUUID();
  const now = new Date().toISOString();

  if (permanent) {
    await db.batch([
      db.delete(userAssignments).where(eq(userAssignments.id, assignmentId)),
      db.insert(auditEvents).values({
        id: auditId,
        actorId: caller.id,
        action: 'DUTY_REMOVED',
        entityType: 'user_assignment',
        entityId: assignmentId,
        reason: `Assignment permanently removed by ${caller.loginId}`,
        createdAt: now,
      }),
    ]);

    return c.json({
      success: true,
      message: 'Assignment permanently removed.',
    });
  }

  await db.batch([
    db
      .update(userAssignments)
      .set({ isActive: 0 })
      .where(eq(userAssignments.id, assignmentId)),
    db.insert(auditEvents).values({
      id: auditId,
      actorId: caller.id,
      action: 'DUTY_DEACTIVATED',
      entityType: 'user_assignment',
      entityId: assignmentId,
      reason: `Assignment deactivated by ${caller.loginId}`,
      createdAt: now,
    }),
  ]);

  return c.json({
    success: true,
    message: 'Assignment successfully deactivated.',
  });
});
