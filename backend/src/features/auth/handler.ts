// backend/src/features/auth/handler.ts
import type { Env } from '../../types/env';
import { error, notFound } from '../../lib/response';

export async function handleAuth(
  request: Request,
  _env: Env,
  _ctx: ExecutionContext,
  url: URL,
): Promise<Response> {
  const path = url.pathname.replace('/api/v2/auth', '');

  if (path === '/login' && request.method === 'POST') {
    // TODO: implement
    return error('Authentication not yet implemented', 501, 'NOT_IMPLEMENTED');
  }

  if (path === '/logout' && request.method === 'POST') {
    return error('Not yet implemented', 501, 'NOT_IMPLEMENTED');
  }

  if (path === '/me' && request.method === 'GET') {
    return error('Not yet implemented', 501, 'NOT_IMPLEMENTED');
  }

  if (path === '/refresh' && request.method === 'POST') {
    return error('Not yet implemented', 501, 'NOT_IMPLEMENTED');
  }

  return notFound();
}
