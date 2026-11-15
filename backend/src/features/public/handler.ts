// backend/src/features/public/handler.ts
import type { Env } from '../../types/env';
import { error } from '../../lib/response';

export async function handlePublic(
  _request: Request,
  _env: Env,
  _ctx: ExecutionContext,
  _url: URL,
): Promise<Response> {
  return error('Public results API not yet implemented', 501, 'NOT_IMPLEMENTED');
}
