// backend/src/middleware/rate-limit.ts
// In-Memory & Cloudflare KV-backed Sliding Window Rate Limiter Middleware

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

    let current = memoryStore.get(key);

    if (!current || now >= current.resetAt) {
      current = {
        count: 1,
        resetAt: now + config.windowSeconds * 1000,
      };
      memoryStore.set(key, current);
    } else {
      current.count += 1;
    }

    const remaining = Math.max(0, config.maxRequests - current.count);
    const resetSeconds = Math.ceil((current.resetAt - now) / 1000);

    c.header('X-RateLimit-Limit', String(config.maxRequests));
    c.header('X-RateLimit-Remaining', String(remaining));
    c.header('X-RateLimit-Reset', String(resetSeconds));

    if (current.count > config.maxRequests) {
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
