// backend/src/auth/service.ts
// Core Authentication and User Security Service

import { eq, and } from 'drizzle-orm';
import type { Database } from '../database/client';
import {
  users,
  userCredentials,
  userSessions,
  userAssignments,
  auditEvents,
} from '../database/schema';
import {
  hashPassword,
  verifyPassword,
  generateSessionToken,
  hashToken,
  validatePasswordStrength,
} from './crypto';
import type { Env } from '../types/env';

export interface AuthContext {
  ipAddress?: string;
  userAgent?: string;
  requestId?: string;
}

export interface AuthenticatedUser {
  id: string;
  loginId: string;
  fullName: string;
  accountStatus: 'active' | 'disabled' | 'locked' | 'pending' | 'suspended';
  mustChangePassword: boolean;
  canProvisionUsers: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface UserDutyAssignment {
  id: string;
  userId: string;
  role: 'SUPER_ADMIN' | 'STATE_ADMIN' | 'LGA_ADMIN' | 'WARD_SUPERVISOR' | 'ELECTION_OFFICER';
  electionId: string | null;
  stateCode: string | null;
  lgaCode: string | null;
  wardCode: string | null;
  pollingUnitCode: string | null;
  isActive: boolean;
  createdAt: string;
}

export interface SessionData {
  sessionId: string;
  token: string;
  tokenHash: string;
  expiresAt: string;
  user: AuthenticatedUser;
  assignments: UserDutyAssignment[];
}

export class AuthService {
  constructor(private db: Database, private env?: Env) {}

  /**
   * Tamper-evident Audit Event Logger
   */
  async logAudit(params: {
    actorId?: string | null;
    action: string;
    entityType: string;
    entityId: string;
    requestId?: string | null;
    beforeJson?: string | null;
    afterJson?: string | null;
    reason?: string | null;
  }): Promise<void> {
    try {
      await this.db.insert(auditEvents).values({
        id: crypto.randomUUID(),
        actorId: params.actorId || null,
        action: params.action,
        entityType: params.entityType,
        entityId: params.entityId,
        requestId: params.requestId || null,
        beforeJson: params.beforeJson || null,
        afterJson: params.afterJson || null,
        reason: params.reason || null,
      });
    } catch (err) {
      console.error('[Audit Logger Error]: Failed to write audit event', err);
    }
  }

  /**
   * Authenticate user with loginId and password
   */
  async login(
    loginId: string,
    passwordPlain: string,
    context: AuthContext = {}
  ): Promise<SessionData> {
    // 1. Fetch user record
    const [user] = await this.db
      .select()
      .from(users)
      .where(eq(users.loginId, loginId.trim()))
      .limit(1);

    if (!user) {
      await this.logAudit({
        actorId: null,
        action: 'LOGIN_FAILURE',
        entityType: 'user',
        entityId: loginId,
        requestId: context.requestId,
        reason: 'User not found',
      });
      throw new AuthError('INVALID_CREDENTIALS', 'Invalid login credentials provided.', 401);
    }

    // 2. Check account status
    if (user.accountStatus !== 'active') {
      const isSuspended = user.accountStatus === 'suspended';
      const isPending = user.accountStatus === 'pending';
      const isDeactivated = user.accountStatus === 'deactivated' || user.accountStatus === 'disabled';
      const errorCode = isSuspended
        ? 'ACCOUNT_SUSPENDED'
        : isPending
        ? 'ACCOUNT_PENDING'
        : isDeactivated
        ? 'ACCOUNT_DEACTIVATED'
        : 'ACCOUNT_NOT_ACTIVE';
      await this.logAudit({
        actorId: user.id,
        action: isSuspended ? 'LOGIN_BLOCKED_SUSPENDED' : isPending ? 'LOGIN_BLOCKED_PENDING' : 'LOGIN_BLOCKED',
        entityType: 'user',
        entityId: user.id,
        requestId: context.requestId,
        reason: `Account status is ${user.accountStatus}`,
      });
      throw new AuthError(
        errorCode,
        `Account is currently ${user.accountStatus}. Contact your electoral administrator.`,
        403
      );
    }

    // 3. Verify user credentials
    const [cred] = await this.db
      .select()
      .from(userCredentials)
      .where(eq(userCredentials.userId, user.id))
      .limit(1);

    if (!cred) {
      await this.logAudit({
        actorId: user.id,
        action: 'LOGIN_FAILURE',
        entityType: 'user',
        entityId: user.id,
        requestId: context.requestId,
        reason: 'No credentials configured',
      });
      throw new AuthError('INVALID_CREDENTIALS', 'Invalid login credentials provided.', 401);
    }

    const isValidPassword = await verifyPassword(
      passwordPlain,
      cred.passwordHash,
      cred.passwordSalt,
      cred.iterations
    );

    if (!isValidPassword) {
      await this.logAudit({
        actorId: user.id,
        action: 'LOGIN_FAILURE',
        entityType: 'user',
        entityId: user.id,
        requestId: context.requestId,
        reason: 'Incorrect password',
      });
      throw new AuthError('INVALID_CREDENTIALS', 'Invalid login credentials provided.', 401);
    }

    // 4. Retrieve active duty assignments
    const rawAssignments = await this.db
      .select()
      .from(userAssignments)
      .where(and(eq(userAssignments.userId, user.id), eq(userAssignments.isActive, 1)));

    const assignments: UserDutyAssignment[] = rawAssignments.map((a) => ({
      id: a.id,
      userId: a.userId,
      role: a.role as any,
      electionId: a.electionId,
      stateCode: a.stateCode,
      lgaCode: a.lgaCode,
      wardCode: a.wardCode,
      pollingUnitCode: a.pollingUnitCode,
      isActive: Boolean(a.isActive),
      createdAt: a.createdAt,
    }));

    // 5. Generate secure session token and session record
    const token = generateSessionToken();
    const tokenHash = await hashToken(token);
    const sessionId = crypto.randomUUID();
    // 24 hour session validity
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

    await this.db.insert(userSessions).values({
      id: sessionId,
      userId: user.id,
      tokenHash,
      expiresAt,
      isRevoked: 0,
      userAgent: context.userAgent || null,
      ipAddress: context.ipAddress || null,
    });

    // 6. Fast-path cache in Cloudflare KV if available
    if (this.env?.SESSIONS && typeof this.env.SESSIONS.put === 'function') {
      try {
        await this.env.SESSIONS.put(
          `session:${tokenHash}`,
          JSON.stringify({
            sessionId,
            userId: user.id,
            expiresAt,
          }),
          { expirationTtl: 86400 }
        );
      } catch (kvErr) {
        console.warn('[KV Cache Warning]: Unable to cache session in KV', kvErr);
      }
    }

    // 7. Audit success
    await this.logAudit({
      actorId: user.id,
      action: 'LOGIN_SUCCESS',
      entityType: 'user',
      entityId: user.id,
      requestId: context.requestId,
      reason: `Authenticated from ${context.ipAddress || 'unknown'}`,
    });

    return {
      sessionId,
      token,
      tokenHash,
      expiresAt,
      user: {
        id: user.id,
        loginId: user.loginId,
        fullName: user.fullName,
        accountStatus: user.accountStatus as any,
        mustChangePassword: Boolean(user.mustChangePassword),
        canProvisionUsers: Boolean(user.canProvisionUsers),
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      },
      assignments,
    };
  }

  /**
   * Validate a Bearer session token
   */
  async validateSession(
    token: string
  ): Promise<{ user: AuthenticatedUser; assignments: UserDutyAssignment[]; sessionId: string }> {
    if (!token || typeof token !== 'string') {
      throw new AuthError('UNAUTHORIZED', 'Missing or invalid authentication token.', 401);
    }

    const tokenHash = await hashToken(token);

    // Warm KV cache / verify cache layer if available
    if (this.env?.SESSIONS && typeof this.env.SESSIONS.get === 'function') {
      try {
        await this.env.SESSIONS.get(`session:${tokenHash}`);
      } catch (_kvErr) {
        // Fall back to database query
      }
    }

    // Query D1 database for the session
    const [session] = await this.db
      .select()
      .from(userSessions)
      .where(and(eq(userSessions.tokenHash, tokenHash), eq(userSessions.isRevoked, 0)))
      .limit(1);

    if (!session) {
      throw new AuthError('INVALID_SESSION', 'Session not found or has been revoked.', 401);
    }

    // Check expiration
    if (new Date(session.expiresAt).getTime() <= Date.now()) {
      throw new AuthError('SESSION_EXPIRED', 'Your session has expired. Please log in again.', 401);
    }

    // Fetch user
    const [user] = await this.db
      .select()
      .from(users)
      .where(eq(users.id, session.userId))
      .limit(1);

    if (!user || user.accountStatus !== 'active') {
      const isSuspended = user?.accountStatus === 'suspended';
      const isPending = user?.accountStatus === 'pending';
      const errorCode = isSuspended
        ? 'ACCOUNT_SUSPENDED'
        : isPending
        ? 'ACCOUNT_PENDING'
        : 'ACCOUNT_INACTIVE';
      throw new AuthError(
        errorCode,
        `User account is ${user?.accountStatus || 'not found'}.`,
        403
      );
    }

    // Fetch active assignments
    const rawAssignments = await this.db
      .select()
      .from(userAssignments)
      .where(and(eq(userAssignments.userId, user.id), eq(userAssignments.isActive, 1)));

    const assignments: UserDutyAssignment[] = rawAssignments.map((a) => ({
      id: a.id,
      userId: a.userId,
      role: a.role as any,
      electionId: a.electionId,
      stateCode: a.stateCode,
      lgaCode: a.lgaCode,
      wardCode: a.wardCode,
      pollingUnitCode: a.pollingUnitCode,
      isActive: Boolean(a.isActive),
      createdAt: a.createdAt,
    }));

    return {
      sessionId: session.id,
      user: {
        id: user.id,
        loginId: user.loginId,
        fullName: user.fullName,
        accountStatus: user.accountStatus as any,
        mustChangePassword: Boolean(user.mustChangePassword),
        canProvisionUsers: Boolean(user.canProvisionUsers),
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      },
      assignments,
    };
  }

  /**
   * Revoke session on logout
   */
  async logout(token: string, context: AuthContext = {}): Promise<void> {
    if (!token) return;

    const tokenHash = await hashToken(token);

    // Revoke in D1
    const [session] = await this.db
      .select()
      .from(userSessions)
      .where(eq(userSessions.tokenHash, tokenHash))
      .limit(1);

    if (session) {
      await this.db
        .update(userSessions)
        .set({ isRevoked: 1 })
        .where(eq(userSessions.id, session.id));

      await this.logAudit({
        actorId: session.userId,
        action: 'LOGOUT',
        entityType: 'session',
        entityId: session.id,
        requestId: context.requestId,
        reason: 'Explicit user logout',
      });
    }

    // Invalidate in KV
    if (this.env?.SESSIONS && typeof this.env.SESSIONS.delete === 'function') {
      try {
        await this.env.SESSIONS.delete(`session:${tokenHash}`);
      } catch (kvErr) {
        console.warn('[KV Session Delete Warning]:', kvErr);
      }
    }
  }

  /**
   * Change user password
   */
  async changePassword(
    userId: string,
    currentPasswordPlain: string,
    newPasswordPlain: string,
    context: AuthContext = {}
  ): Promise<void> {
    const strength = validatePasswordStrength(newPasswordPlain);
    if (!strength.valid) {
      throw new AuthError('WEAK_PASSWORD', strength.reason || 'Password does not meet strength rules.', 400);
    }

    const [cred] = await this.db
      .select()
      .from(userCredentials)
      .where(eq(userCredentials.userId, userId))
      .limit(1);

    if (!cred) {
      throw new AuthError('NOT_FOUND', 'User credentials not found.', 404);
    }

    const isValidCurrent = await verifyPassword(
      currentPasswordPlain,
      cred.passwordHash,
      cred.passwordSalt,
      cred.iterations
    );

    if (!isValidCurrent) {
      await this.logAudit({
        actorId: userId,
        action: 'PASSWORD_CHANGE_FAILED',
        entityType: 'user',
        entityId: userId,
        requestId: context.requestId,
        reason: 'Current password verification failed',
      });
      throw new AuthError('INVALID_CREDENTIALS', 'Incorrect current password.', 400);
    }

    const { hashHex, saltHex, iterations } = await hashPassword(newPasswordPlain);

    await this.db
      .update(userCredentials)
      .set({
        passwordHash: hashHex,
        passwordSalt: saltHex,
        iterations,
      })
      .where(eq(userCredentials.userId, userId));

    await this.db
      .update(users)
      .set({
        mustChangePassword: 0,
      })
      .where(eq(users.id, userId));

    await this.logAudit({
      actorId: userId,
      action: 'PASSWORD_CHANGED',
      entityType: 'user',
      entityId: userId,
      requestId: context.requestId,
      reason: 'User successfully updated password',
    });
  }

  /**
   * Reset user password (either by user themselves with current password, or by SUPER_ADMIN administrative action)
   */
  async resetPassword(
    targetUserId: string,
    newPasswordPlain: string,
    currentPasswordPlain?: string,
    callerIsSuperAdmin: boolean = false,
    context: AuthContext = {}
  ): Promise<void> {
    const strength = validatePasswordStrength(newPasswordPlain);
    if (!strength.valid) {
      throw new AuthError('WEAK_PASSWORD', strength.reason || 'Password does not meet strength rules.', 400);
    }

    const [cred] = await this.db
      .select()
      .from(userCredentials)
      .where(eq(userCredentials.userId, targetUserId))
      .limit(1);

    if (!cred) {
      throw new AuthError('NOT_FOUND', 'User credentials not found.', 404);
    }

    if (!callerIsSuperAdmin) {
      if (!currentPasswordPlain) {
        throw new AuthError('CURRENT_PASSWORD_REQUIRED', 'Current password is required to reset password.', 400);
      }
      const isValid = await verifyPassword(
        currentPasswordPlain,
        cred.passwordHash,
        cred.passwordSalt,
        cred.iterations
      );
      if (!isValid) {
        await this.logAudit({
          actorId: targetUserId,
          action: 'PASSWORD_RESET_FAILED',
          entityType: 'user',
          entityId: targetUserId,
          requestId: context.requestId,
          reason: 'Current password verification failed during reset',
        });
        throw new AuthError('INVALID_CREDENTIALS', 'Incorrect current password.', 400);
      }
    }

    const { hashHex, saltHex, iterations } = await hashPassword(newPasswordPlain);

    await this.db
      .update(userCredentials)
      .set({
        passwordHash: hashHex,
        passwordSalt: saltHex,
        iterations,
      })
      .where(eq(userCredentials.userId, targetUserId));

    await this.db
      .update(users)
      .set({
        mustChangePassword: 0,
      })
      .where(eq(users.id, targetUserId));

    await this.logAudit({
      actorId: targetUserId,
      action: 'PASSWORD_RESET',
      entityType: 'user',
      entityId: targetUserId,
      requestId: context.requestId,
      reason: callerIsSuperAdmin
        ? 'Password reset by Super Administrator'
        : 'Password reset by user with current password',
    });
  }

  /**
   * List active sessions for an authenticated user across devices
   */
  async listActiveSessions(
    userId: string,
    currentSessionId?: string
  ): Promise<
    Array<{
      id: string;
      ipAddress: string | null;
      userAgent: string | null;
      createdAt: string;
      expiresAt: string;
      isCurrent: boolean;
    }>
  > {
    const sessions = await this.db
      .select()
      .from(userSessions)
      .where(and(eq(userSessions.userId, userId), eq(userSessions.isRevoked, 0)));

    const now = Date.now();
    return sessions
      .filter((s) => new Date(s.expiresAt).getTime() > now)
      .map((s) => ({
        id: s.id,
        ipAddress: s.ipAddress,
        userAgent: s.userAgent,
        createdAt: s.createdAt,
        expiresAt: s.expiresAt,
        isCurrent: s.id === currentSessionId,
      }));
  }

  /**
   * Revoke a specific session for a user (e.g. from a remote device)
   */
  async revokeSession(userId: string, sessionId: string, context: AuthContext = {}): Promise<boolean> {
    const [session] = await this.db
      .select()
      .from(userSessions)
      .where(and(eq(userSessions.id, sessionId), eq(userSessions.userId, userId)))
      .limit(1);

    if (!session) return false;

    await this.db
      .update(userSessions)
      .set({ isRevoked: 1 })
      .where(eq(userSessions.id, sessionId));

    if (this.env?.SESSIONS && typeof this.env.SESSIONS.delete === 'function') {
      try {
        await this.env.SESSIONS.delete(`session:${session.tokenHash}`);
      } catch (_) {}
    }

    await this.logAudit({
      actorId: userId,
      action: 'SESSION_REVOKED',
      entityType: 'session',
      entityId: sessionId,
      requestId: context.requestId,
      reason: 'User revoked specific device session',
    });

    return true;
  }

  /**
   * Revoke all active sessions for a user except the current one
   */
  async revokeOtherSessions(
    userId: string,
    currentSessionId: string,
    context: AuthContext = {}
  ): Promise<number> {
    const otherSessions = await this.db
      .select()
      .from(userSessions)
      .where(and(eq(userSessions.userId, userId), eq(userSessions.isRevoked, 0)));

    let revokedCount = 0;
    for (const s of otherSessions) {
      if (s.id !== currentSessionId) {
        await this.db.update(userSessions).set({ isRevoked: 1 }).where(eq(userSessions.id, s.id));
        if (this.env?.SESSIONS && typeof this.env.SESSIONS.delete === 'function') {
          try {
            await this.env.SESSIONS.delete(`session:${s.tokenHash}`);
          } catch (_) {}
        }
        revokedCount++;
      }
    }

    await this.logAudit({
      actorId: userId,
      action: 'OTHER_SESSIONS_REVOKED',
      entityType: 'user',
      entityId: userId,
      requestId: context.requestId,
      reason: `User revoked ${revokedCount} other active sessions`,
    });

    return revokedCount;
  }
}

export class AuthError extends Error {
  constructor(
    public code: string,
    message: string,
    public status: number = 400
  ) {
    super(message);
    this.name = 'AuthError';
  }
}
