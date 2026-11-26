// backend/src/router.ts
// Request router delegating to the unified Hono application

import type { Env } from './types/env';
import { app } from './app';

export const router = {
  async handle(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    return app.fetch(request, env, ctx);
  },
};
