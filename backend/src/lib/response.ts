// backend/src/lib/response.ts
// Shared HTTP response helpers

export function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

export function error(message: string, status = 400, code?: string): Response {
  return json({ success: false, error: { message, code: code ?? 'ERROR' } }, status);
}

export function notFound(message = 'Not found'): Response {
  return error(message, 404, 'NOT_FOUND');
}

export function unauthorized(message = 'Unauthorized'): Response {
  return error(message, 401, 'UNAUTHORIZED');
}

export function forbidden(message = 'Forbidden'): Response {
  return error(message, 403, 'FORBIDDEN');
}

export function methodNotAllowed(): Response {
  return error('Method not allowed', 405, 'METHOD_NOT_ALLOWED');
}

export function cors(): Response {
  return new Response(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      'Access-Control-Max-Age': '86400',
    },
  });
}
