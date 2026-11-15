// backend/src/features/auth/router.ts
// Authentication & Session Endpoints (/api/v2/auth)

import { Hono } from 'hono';
import type { Env } from '../../types/env';
import { createDb } from '../../database/client';
import { AuthService, type AuthContext } from '../../auth/service';
import { authMiddleware, type AuthVariables } from '../../middleware/auth';
import { rateLimit } from '../../middleware/rate-limit';

export const authRouter = new Hono<{ Bindings: Env; Variables: AuthVariables }>();

/**
 * POST /api/v2/auth/login
 * Public endpoint to authenticate user credentials and obtain session token
 */
authRouter.post('/login', rateLimit({ maxRequests: 50, windowSeconds: 60, keyPrefix: 'auth_login' }), async (c) => {
  let body: any;
  try {
    body = await c.req.json();
  } catch {
    return c.json(
      {
        success: false,
        error: { code: 'INVALID_REQUEST', message: 'Request body must be valid JSON.' },
      },
      400
    );
  }

  const { loginId, username, password } = body;
  const targetLoginId = loginId || username;

  if (!targetLoginId || typeof targetLoginId !== 'string') {
    return c.json(
      {
        success: false,
        error: { code: 'MISSING_FIELD', message: 'Field "loginId" is required.' },
      },
      400
    );
  }

  if (!password || typeof password !== 'string') {
    return c.json(
      {
        success: false,
        error: { code: 'MISSING_FIELD', message: 'Field "password" is required.' },
      },
      400
    );
  }

  const db = createDb(c.env.DB);
  const authService = new AuthService(db, c.env);

  const context: AuthContext = {
    ipAddress: c.req.header('cf-connecting-ip') || c.req.header('x-forwarded-for') || '127.0.0.1',
    userAgent: c.req.header('user-agent') || 'unknown',
    requestId: c.req.header('cf-ray') || crypto.randomUUID(),
  };

  try {
    const session = await authService.login(targetLoginId, password, context);
    return c.json({
      success: true,
      data: {
        token: session.token,
        tokenType: 'Bearer',
        expiresAt: session.expiresAt,
        user: session.user,
        assignments: session.assignments,
      },
    });
  } catch (err: any) {
    const status = err.status || 400;
    return c.json(
      {
        success: false,
        error: {
          code: err.code || 'AUTHENTICATION_FAILED',
          message: err.message || 'Authentication failed.',
        },
      },
      status
    );
  }
});

/**
 * POST /api/v2/auth/logout
 * Protected endpoint to revoke active session token
 */
authRouter.post('/logout', authMiddleware, async (c) => {
  const authService = c.get('authService');
  const token = c.get('token');
  const context: AuthContext = {
    ipAddress: c.req.header('cf-connecting-ip') || '127.0.0.1',
    userAgent: c.req.header('user-agent') || 'unknown',
    requestId: c.req.header('cf-ray') || crypto.randomUUID(),
  };

  await authService.logout(token, context);

  return c.json({
    success: true,
    message: 'Session successfully revoked.',
  });
});

/**
 * GET /api/v2/auth/me
 * Protected endpoint returning authenticated caller and duty assignments
 */
authRouter.get('/me', authMiddleware, async (c) => {
  const user = c.get('user');
  const assignments = c.get('assignments');

  return c.json({
    success: true,
    data: {
      user,
      assignments,
    },
  });
});

/**
 * POST /api/v2/auth/change-password
 * Protected endpoint to change user password
 */
authRouter.post('/change-password', authMiddleware, async (c) => {
  let body: any;
  try {
    body = await c.req.json();
  } catch {
    return c.json(
      {
        success: false,
        error: { code: 'INVALID_REQUEST', message: 'Request body must be valid JSON.' },
      },
      400
    );
  }

  const { currentPassword, newPassword } = body;
  if (!currentPassword || !newPassword) {
    return c.json(
      {
        success: false,
        error: {
          code: 'MISSING_FIELDS',
          message: 'Both "currentPassword" and "newPassword" are required.',
        },
      },
      400
    );
  }

  const user = c.get('user');
  const authService = c.get('authService');
  const context: AuthContext = {
    ipAddress: c.req.header('cf-connecting-ip') || '127.0.0.1',
    userAgent: c.req.header('user-agent') || 'unknown',
    requestId: c.req.header('cf-ray') || crypto.randomUUID(),
  };

  try {
    await authService.changePassword(user.id, currentPassword, newPassword, context);
    return c.json({
      success: true,
      message: 'Password successfully updated.',
    });
  } catch (err: any) {
    const status = err.status || 400;
    return c.json(
      {
        success: false,
        error: {
          code: err.code || 'PASSWORD_UPDATE_FAILED',
          message: err.message || 'Failed to update password.',
        },
      },
      status
    );
  }
});

/**
 * POST /api/v2/auth/refresh
 * Protected endpoint to verify and prolong session validity
 */
authRouter.post('/refresh', authMiddleware, async (c) => {
  const user = c.get('user');
  const assignments = c.get('assignments');
  const token = c.get('token');

  return c.json({
    success: true,
    data: {
      token,
      tokenType: 'Bearer',
      user,
      assignments,
    },
  });
});

/**
 * GET /api/v2/auth/sessions
 * Protected endpoint returning all active device sessions for authenticated user
 */
authRouter.get('/sessions', authMiddleware, async (c) => {
  const user = c.get('user');
  const authService = c.get('authService');
  const sessionId = c.get('sessionId');

  const sessions = await authService.listActiveSessions(user.id, sessionId);
  return c.json({
    success: true,
    data: {
      sessions,
      totalActive: sessions.length,
    },
  });
});

/**
 * POST /api/v2/auth/sessions/:sessionId/revoke
 * Protected endpoint to revoke a specific remote device session
 */
authRouter.post('/sessions/:sessionId/revoke', authMiddleware, async (c) => {
  const user = c.get('user');
  const authService = c.get('authService');
  const targetSessionId = c.req.param('sessionId');
  const context: AuthContext = {
    ipAddress: c.req.header('cf-connecting-ip') || '127.0.0.1',
    userAgent: c.req.header('user-agent') || 'unknown',
    requestId: c.req.header('cf-ray') || crypto.randomUUID(),
  };

  const revoked = await authService.revokeSession(user.id, targetSessionId, context);
  if (!revoked) {
    return c.json(
      {
        success: false,
        error: { code: 'SESSION_NOT_FOUND', message: 'Active session not found or already revoked.' },
      },
      404
    );
  }

  return c.json({
    success: true,
    message: 'Device session successfully revoked.',
  });
});

/**
 * POST /api/v2/auth/sessions/revoke-others
 * Protected endpoint to revoke all other device sessions except the current one
 */
authRouter.post('/sessions/revoke-others', authMiddleware, async (c) => {
  const user = c.get('user');
  const authService = c.get('authService');
  const currentSessionId = c.get('sessionId');
  const context: AuthContext = {
    ipAddress: c.req.header('cf-connecting-ip') || '127.0.0.1',
    userAgent: c.req.header('user-agent') || 'unknown',
    requestId: c.req.header('cf-ray') || crypto.randomUUID(),
  };

  const revokedCount = await authService.revokeOtherSessions(user.id, currentSessionId, context);
  return c.json({
    success: true,
    message: `Successfully revoked ${revokedCount} other device sessions.`,
    data: {
      revokedCount,
    },
  });
});
