// backend/src/index.ts
// Smart Electoral Results V2 — Cloudflare Worker entry point

import { app } from './app';
import { handleQueueBatch } from './queues/consumer';
import type { Env } from './types/env';
import type { QueueMessage } from './queues/types';

export default {
  // HTTP Fetch Handler
  fetch(request: Request, env: Env, ctx: ExecutionContext): Response | Promise<Response> {
    return app.fetch(request, env, ctx);
  },

  // Cloudflare Queue Consumer Handler
  async queue(batch: MessageBatch<QueueMessage>, env: Env, ctx: ExecutionContext): Promise<void> {
    return handleQueueBatch(batch, env, ctx);
  },
};
