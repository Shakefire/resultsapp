// backend/src/middleware/auth.ts
// Bearer Token Authentication Middleware for Hono

import type { Context, Next } from 'hono';
import { createDb } from '../database/client';
import { AuthService, type AuthenticatedUser, type UserDutyAssignment } from '../auth/service';
import type { Env } from '../types/env';

export interface AuthVariables {
  user: AuthenticatedUser;
  assignments: UserDutyAssignment[];
  sessionId: string;
  token: string;
  authService: AuthService;
}

/**
 * Extracts Bearer token from Authorization header, validates session,
 * and sets authenticated context variables.
 */
export async function authMiddleware(c: Context<{ Bindings: Env; Variables: AuthVariables }>, next: Next) {
  const authHeader = c.req.header('Authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return c.json(
      {
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: 'Missing or malformed Authorization header. Expected Bearer token.',
        },
      },
      401
    );
  }

  const token = authHeader.substring(7).trim();
  if (!token) {
    return c.json(
      {
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: 'Empty Bearer token provided.',
        },
      },
      401
    );
  }

  const db = createDb(c.env.DB);
  const authService = new AuthService(db, c.env);

  try {
    const sessionData = await authService.validateSession(token);
    c.set('user', sessionData.user);
    c.set('assignments', sessionData.assignments);
    c.set('sessionId', sessionData.sessionId);
    c.set('token', token);
    c.set('authService', authService);
    await next();
  } catch (err: any) {
    const status = err.status || 401;
    return c.json(
      {
        success: false,
        error: {
          code: err.code || 'UNAUTHORIZED',
          message: err.message || 'Session verification failed.',
        },
      },
      status
    );
  }
}
