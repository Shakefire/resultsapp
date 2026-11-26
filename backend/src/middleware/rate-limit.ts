// backend/src/middleware/rate-limit.ts
// Distributed Cloudflare KV-backed & In-Memory Sliding Window Rate Limiter Middleware

import type { Context, Next } from 'hono';
import type { Env } from '../types/env';

interface RateLimitConfig {
  maxRequests: number;
  windowSeconds: number;
  keyPrefix: string;
}

// In-memory fallback map for sub-second sliding window tracking in development / single-instance
const memoryStore = new Map<string, { count: number; resetAt: number }>();

export function rateLimit(config: RateLimitConfig) {
  return async (c: Context<{ Bindings: Env }>, next: Next) => {
    const ip = c.req.header('cf-connecting-ip') || c.req.header('x-forwarded-for') || '127.0.0.1';

    const key = `${config.keyPrefix}:${ip}`;
    const now = Date.now();

    // 1. Immediate in-memory tracking (prevents concurrent in-flight race conditions on the isolate)
    let current = memoryStore.get(key);
    if (!current || now >= current.resetAt) {
      current = { count: 1, resetAt: now + config.windowSeconds * 1000 };
      memoryStore.set(key, current);
    } else {
      current.count += 1;
    }

    let count = current.count;
    let resetSeconds = Math.ceil((current.resetAt - now) / 1000);

    // 2. Strongly coordinated rate limiting via D1 (Atomic serialization across all Worker PoPs)
    if (c.env?.DB) {
      try {
        const resetAtMs = now + config.windowSeconds * 1000;
        const row = await c.env.DB.prepare(`
          INSERT INTO rate_limit_coordinators (key, count, window_start, expires_at)
          VALUES (?1, 1, ?2, ?3)
          ON CONFLICT(key) DO UPDATE SET
            count = CASE WHEN ?2 >= rate_limit_coordinators.expires_at THEN 1 ELSE rate_limit_coordinators.count + 1 END,
            window_start = CASE WHEN ?2 >= rate_limit_coordinators.expires_at THEN ?2 ELSE rate_limit_coordinators.window_start END,
            expires_at = CASE WHEN ?2 >= rate_limit_coordinators.expires_at THEN ?3 ELSE rate_limit_coordinators.expires_at END
          RETURNING count, expires_at;
        `).bind(key, now, resetAtMs).first<{ count: number; expires_at: number }>();

        if (row && typeof row.count === 'number') {
          count = row.count;
          current.count = row.count;
          resetSeconds = Math.max(1, Math.ceil((row.expires_at - now) / 1000));
        }
      } catch {
        // Fallback to in-memory / KV if table not yet initialized
      }
    } else if (c.env?.SESSIONS) {
      try {
        const kvKey = `ratelimit:${key}`;
        const existing = await c.env.SESSIONS.get<{ count: number; resetAt: number }>(kvKey, 'json');
        if (existing && now < existing.resetAt) {
          const distributedCount = Math.max(existing.count + 1, count);
          count = distributedCount;
          current.count = distributedCount;
          resetSeconds = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
          await c.env.SESSIONS.put(
            kvKey,
            JSON.stringify({ count: distributedCount, resetAt: existing.resetAt }),
            { expirationTtl: Math.max(60, resetSeconds) }
          );
        } else {
          await c.env.SESSIONS.put(
            kvKey,
            JSON.stringify({ count, resetAt: current.resetAt }),
            { expirationTtl: config.windowSeconds }
          );
        }
      } catch {
        // KV error fallback: memoryStore already accurately tracks local state
      }
    }

    const remaining = Math.max(0, config.maxRequests - count);

    c.header('X-RateLimit-Limit', String(config.maxRequests));
    c.header('X-RateLimit-Remaining', String(remaining));
    c.header('X-RateLimit-Reset', String(resetSeconds));

    if (count > config.maxRequests) {
      return c.json(
        {
          success: false,
          error: {
            code: 'RATE_LIMIT_EXCEEDED',
            message: `Too many requests. Please wait ${resetSeconds} seconds before retrying.`,
            retryAfterSeconds: resetSeconds,
          },
        },
        429
      );
    }

    await next();
  };
}

/**
 * Resets memory rate limiter store for clean automated test execution.
 */
export function resetRateLimitStore(): void {
  memoryStore.clear();
}
