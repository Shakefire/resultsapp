// backend/src/router.ts
// Central request router — routes to feature handlers by path prefix

import type { Env } from './types/env';
import { cors, json, notFound } from './lib/response';

import { handleAuth } from './features/auth/handler';
import { handleElections } from './features/elections/handler';
import { handleResults } from './features/results/handler';
import { handleEvidence } from './features/evidence/handler';
import { handleAdmin } from './features/admin/handler';
import { handlePublic } from './features/public/handler';

const ROUTE_MAP: Array<{
  prefix: string;
  handler: (req: Request, env: Env, ctx: ExecutionContext, url: URL) => Promise<Response>;
}> = [
  { prefix: '/api/v2/auth',      handler: handleAuth },
  { prefix: '/api/v2/elections', handler: handleElections },
  { prefix: '/api/v2/results',   handler: handleResults },
  { prefix: '/api/v2/evidence',  handler: handleEvidence },
  { prefix: '/api/v2/admin',     handler: handleAdmin },
  { prefix: '/api/v2/public',    handler: handlePublic },
];

export const router = {
  async handle(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);

    // Handle CORS preflight
    if (request.method === 'OPTIONS') {
      return cors();
    }

    // Health check
    if (url.pathname === '/health' || url.pathname === '/api/v2/health') {
      return json({ status: 'ok', version: '2.0.0', environment: env.ENVIRONMENT });
    }

    // Route to feature handlers
    for (const route of ROUTE_MAP) {
      if (url.pathname.startsWith(route.prefix)) {
        const response = await route.handler(request, env, ctx, url);
        return addCorsHeaders(response);
      }
    }

    return addCorsHeaders(notFound('Endpoint not found'));
  },
};

function addCorsHeaders(response: Response): Response {
  const headers = new Headers(response.headers);
  headers.set('Access-Control-Allow-Origin', '*');
  headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  return new Response(response.body, { status: response.status, headers });
}
