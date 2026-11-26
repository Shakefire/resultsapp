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
  // Rule: SUPER_ADMIN cannot be created through ordinary account provisioning
  if (targetRole === 'SUPER_ADMIN') {
    return {
      allowed: false,
      reason: 'SUPER_ADMIN accounts cannot be created through ordinary account provisioning (Controlled bootstrap only). Vertical Privilege Escalation Denied.',
    };
  }

  const hasPerm =
    Boolean(canProvisionFlag) ||
    callerAssignments.some((a) =>
      a.isActive && ['SUPER_ADMIN', 'STATE_ADMIN', 'LGA_ADMIN', 'WARD_SUPERVISOR'].includes(a.role)
    );
  if (!hasPerm) {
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

  // WARD_SUPERVISOR can provision ELECTION_OFFICER within their assigned Ward
  const wardSupervisorAssignment = callerAssignments.find(
    (a) => a.isActive && a.role === 'WARD_SUPERVISOR'
  );
  if (wardSupervisorAssignment) {
    if (targetRole !== 'ELECTION_OFFICER') {
      return {
        allowed: false,
        reason: 'Ward Supervisors can only provision Election Officers.',
      };
    }
    if (
      !targetScope.stateCode ||
      !targetScope.lgaCode ||
      !targetScope.wardCode ||
      targetScope.stateCode !== wardSupervisorAssignment.stateCode ||
      targetScope.lgaCode !== wardSupervisorAssignment.lgaCode ||
      targetScope.wardCode !== wardSupervisorAssignment.wardCode
    ) {
      return {
        allowed: false,
        reason: 'Ward Supervisors can only provision Election Officers within their assigned Ward.',
      };
    }
    return { allowed: true };
  }

  // Election Officers cannot provision users
  return { allowed: false, reason: 'Your role does not permit provisioning user accounts.' };
}

/**
 * Validates whether the caller has authority to manage (view details, reset password, change status, revoke sessions) a target user.
 */
export function canManageTargetUser(
  callerAssignments: UserDutyAssignment[],
  callerId: string,
  targetAssignments: UserDutyAssignment[],
  targetUser: { id: string; loginId: string; accountStatus: string }
): { allowed: boolean; reason?: string } {
  // SUPER_ADMIN has nationwide authority over all accounts
  if (isSuperAdmin(callerAssignments)) {
    return { allowed: true };
  }

  // Non-Super Admin cannot manage a SUPER_ADMIN account
  if (isSuperAdmin(targetAssignments)) {
    return {
      allowed: false,
      reason: 'Access denied: Cannot administer a SUPER_ADMIN account.',
    };
  }

  // STATE_ADMIN can manage accounts strictly within their state and below STATE_ADMIN tier
  const stateAdminAssignment = callerAssignments.find((a) => a.isActive && a.role === 'STATE_ADMIN');
  if (stateAdminAssignment) {
    const targetHasHigherOrEqual = targetAssignments.some(
      (a) => a.isActive && (a.role === 'SUPER_ADMIN' || a.role === 'STATE_ADMIN')
    );
    if (targetHasHigherOrEqual) {
      return {
        allowed: false,
        reason: 'State Admins cannot administer accounts at or above their administrative tier.',
      };
    }

    const inState = targetAssignments.some(
      (a) => a.isActive && a.stateCode === stateAdminAssignment.stateCode
    );
    if (!inState && targetAssignments.length > 0) {
      return {
        allowed: false,
        reason: 'State Admins can only administer accounts within their assigned state.',
      };
    }

    return { allowed: true };
  }

  // LGA_ADMIN can manage accounts strictly within their LGA and below LGA_ADMIN tier
  const lgaAdminAssignment = callerAssignments.find((a) => a.isActive && a.role === 'LGA_ADMIN');
  if (lgaAdminAssignment) {
    const targetHasHigherOrEqual = targetAssignments.some(
      (a) => a.isActive && (a.role === 'SUPER_ADMIN' || a.role === 'STATE_ADMIN' || a.role === 'LGA_ADMIN')
    );
    if (targetHasHigherOrEqual) {
      return {
        allowed: false,
        reason: 'LGA Admins cannot administer accounts at or above their administrative tier.',
      };
    }

    const inLga = targetAssignments.some(
      (a) =>
        a.isActive &&
        a.stateCode === lgaAdminAssignment.stateCode &&
        a.lgaCode === lgaAdminAssignment.lgaCode
    );
    if (!inLga && targetAssignments.length > 0) {
      return {
        allowed: false,
        reason: 'LGA Admins can only administer accounts within their assigned LGA.',
      };
    }

    return { allowed: true };
  }

  // WARD_SUPERVISOR can manage ELECTION_OFFICER accounts in their ward
  const wardAssignment = callerAssignments.find((a) => a.isActive && a.role === 'WARD_SUPERVISOR');
  if (wardAssignment) {
    const nonElectionOfficers = targetAssignments.some(
      (a) => a.isActive && a.role !== 'ELECTION_OFFICER'
    );
    if (nonElectionOfficers) {
      return {
        allowed: false,
        reason: 'Ward Supervisors can only administer Election Officers.',
      };
    }

    const inWard = targetAssignments.some(
      (a) =>
        a.isActive &&
        a.stateCode === wardAssignment.stateCode &&
        a.lgaCode === wardAssignment.lgaCode &&
        a.wardCode === wardAssignment.wardCode
    );
    if (!inWard && targetAssignments.length > 0) {
      return {
        allowed: false,
        reason: 'Ward Supervisors can only administer Election Officers within their assigned Ward.',
      };
    }

    return { allowed: true };
  }

  return { allowed: false, reason: 'Your role does not grant account administration privileges.' };
}
