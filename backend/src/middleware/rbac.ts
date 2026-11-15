// backend/src/middleware/rbac.ts
// Canonical Role-Based Access Control and Geographic Scope Verification

import type { Context, Next } from 'hono';
import type { AuthVariables } from './auth';
import type { Env } from '../types/env';
import type { CanonicalRole } from '../database/schema/users';
import type { UserDutyAssignment } from '../auth/service';

export interface GeographicTarget {
  stateCode?: string | null;
  lgaCode?: string | null;
  wardCode?: string | null;
  pollingUnitCode?: string | null;
}

/**
 * Checks whether the user has at least one assignment matching the given role(s).
 */
export function hasRole(assignments: UserDutyAssignment[], allowedRoles: CanonicalRole[]): boolean {
  return assignments.some((a) => a.isActive && allowedRoles.includes(a.role));
}

/**
 * Checks whether the user holds the SUPER_ADMIN role with active assignment.
 */
export function isSuperAdmin(assignments: UserDutyAssignment[]): boolean {
  return assignments.some((a) => a.isActive && a.role === 'SUPER_ADMIN');
}

/**
 * Authoritative Business Rule A: ONLY SUPER_ADMIN can edit/correct submitted results.
 * Strictly checks whether the active duty assignments permit modifying submitted results.
 */
export function canEditSubmittedResult(assignments: UserDutyAssignment[]): boolean {
  return isSuperAdmin(assignments);
}

/**
 * Verifies if user assignments grant authority over the specified geographic target.
 */
export function hasGeographicAuthority(
  assignments: UserDutyAssignment[],
  target: GeographicTarget
): boolean {
  // SUPER_ADMIN has nationwide authority
  if (isSuperAdmin(assignments)) {
    return true;
  }

  for (const a of assignments) {
    if (!a.isActive) continue;

    switch (a.role) {
      case 'STATE_ADMIN':
        // Covers everything inside their assigned state
        if (target.stateCode && a.stateCode === target.stateCode) {
          return true;
        }
        break;

      case 'LGA_ADMIN':
        // Covers everything inside their assigned LGA
        if (
          target.stateCode &&
          target.lgaCode &&
          a.stateCode === target.stateCode &&
          a.lgaCode === target.lgaCode
        ) {
          return true;
        }
        break;

      case 'WARD_SUPERVISOR':
        // Covers everything inside their assigned Ward
        if (
          target.stateCode &&
          target.lgaCode &&
          target.wardCode &&
          a.stateCode === target.stateCode &&
          a.lgaCode === target.lgaCode &&
          a.wardCode === target.wardCode
        ) {
          return true;
        }
        break;

      case 'ELECTION_OFFICER':
        // Covers only their specific Polling Unit
        if (target.pollingUnitCode && a.pollingUnitCode === target.pollingUnitCode) {
          if (target.stateCode && a.stateCode && a.stateCode !== target.stateCode) break;
          if (target.lgaCode && a.lgaCode && a.lgaCode !== target.lgaCode) break;
          if (target.wardCode && a.wardCode && a.wardCode !== target.wardCode) break;
          return true;
        }
        break;
    }
  }

  return false;
}

/**
 * Hono Middleware: Require caller to hold one of the specified canonical roles.
 */
export function requireRoles(...allowedRoles: CanonicalRole[]) {
  return async (c: Context<{ Bindings: Env; Variables: AuthVariables }>, next: Next) => {
    const assignments = c.get('assignments') || [];
    if (!hasRole(assignments, allowedRoles)) {
      const user = c.get('user');
      const authService = c.get('authService');
      if (authService && user) {
        await authService.logAudit({
          actorId: user.id,
          action: 'ACCESS_DENIED',
          entityType: 'route',
          entityId: c.req.path,
          reason: `User roles [${assignments.map((a) => a.role).join(', ')}] missing required roles [${allowedRoles.join(', ')}]`,
        });
      }

      return c.json(
        {
          success: false,
          error: {
            code: 'FORBIDDEN_ROLE',
            message: `Access denied. Requires one of the following roles: ${allowedRoles.join(', ')}.`,
          },
        },
        403
      );
    }
    await next();
  };
}

/**
 * Hono Middleware: Require SUPER_ADMIN role.
 */
export const requireSuperAdmin = () => requireRoles('SUPER_ADMIN');

/**
 * Hono Middleware: Strictly enforces Authoritative Business Rule A.
 * Rejects all non-SUPER_ADMIN users attempting to edit submitted results.
 */
export async function enforceResultModificationRuleA(
  c: Context<{ Bindings: Env; Variables: AuthVariables }>,
  next: Next
) {
  const assignments = c.get('assignments') || [];
  const user = c.get('user');

  if (!canEditSubmittedResult(assignments)) {
    const authService = c.get('authService');
    if (authService && user) {
      await authService.logAudit({
        actorId: user.id,
        action: 'RESULT_MODIFICATION_BLOCKED',
        entityType: 'result_submission',
        entityId: c.req.param('id') || 'unknown',
        reason: `Rule A Violation: Non-SUPER_ADMIN (${user.loginId}) attempted to edit submitted results.`,
      });
    }

    return c.json(
      {
        success: false,
        error: {
          code: 'FORBIDDEN_RESULT_MODIFICATION',
          message:
            'Authoritative Business Rule A: Only SUPER_ADMIN accounts are authorized to modify submitted electoral results.',
        },
      },
      403
    );
  }

  await next();
}

/**
 * Validates whether the caller has authority to provision a target role in a given geographic scope.
 */
export function canProvisionTarget(
  callerAssignments: UserDutyAssignment[],
  canProvisionFlag: boolean,
  targetRole: CanonicalRole,
  targetScope: GeographicTarget
): { allowed: boolean; reason?: string } {
  if (!canProvisionFlag) {
    return { allowed: false, reason: 'Caller does not have user provisioning permissions.' };
  }

  if (isSuperAdmin(callerAssignments)) {
    return { allowed: true };
  }

  // STATE_ADMIN can provision LGA_ADMIN, WARD_SUPERVISOR, ELECTION_OFFICER within their state
  const stateAdminAssignment = callerAssignments.find(
    (a) => a.isActive && a.role === 'STATE_ADMIN'
  );
  if (stateAdminAssignment) {
    if (targetRole === 'SUPER_ADMIN' || targetRole === 'STATE_ADMIN') {
      return {
        allowed: false,
        reason: 'State Admins cannot provision Super Admin or State Admin accounts (Vertical Privilege Escalation Denied).',
      };
    }
    if (!targetScope.stateCode || targetScope.stateCode !== stateAdminAssignment.stateCode) {
      return {
        allowed: false,
        reason: 'State Admins can only provision users within their assigned state (Horizontal Boundary Denied).',
      };
    }
    return { allowed: true };
  }

  // LGA_ADMIN can provision WARD_SUPERVISOR, ELECTION_OFFICER within their LGA
  const lgaAdminAssignment = callerAssignments.find((a) => a.isActive && a.role === 'LGA_ADMIN');
  if (lgaAdminAssignment) {
    if (['SUPER_ADMIN', 'STATE_ADMIN', 'LGA_ADMIN'].includes(targetRole)) {
      return {
        allowed: false,
        reason: 'LGA Admins cannot provision Admins at or above their tier.',
      };
    }
    if (
      !targetScope.stateCode ||
      !targetScope.lgaCode ||
      targetScope.stateCode !== lgaAdminAssignment.stateCode ||
      targetScope.lgaCode !== lgaAdminAssignment.lgaCode
    ) {
      return {
        allowed: false,
        reason: 'LGA Admins can only provision users within their assigned LGA.',
      };
    }
    return { allowed: true };
  }

  // Ward Supervisors and Election Officers cannot provision users
  return { allowed: false, reason: 'Your role does not permit provisioning user accounts.' };
}
