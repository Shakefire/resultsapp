// backend/src/features/results/handler.ts
import type { Env } from '../../types/env';
import { error } from '../../lib/response';

export async function handleResults(
  _request: Request,
  _env: Env,
  _ctx: ExecutionContext,
  _url: URL,
): Promise<Response> {
  return error('Results API not yet implemented', 501, 'NOT_IMPLEMENTED');
}
