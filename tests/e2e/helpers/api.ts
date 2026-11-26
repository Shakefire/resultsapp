import { setDefaultResultOrder } from 'node:dns'
import { getConfig } from './env'
import { redact } from './diagnostics'

try {
  setDefaultResultOrder('ipv4first')
} catch {}

export type ApiResult = {
  status: number
  ok: boolean
  json: Record<string, unknown> | null
  text: string
}

async function fetchWithRetry(url: URL | string, init: RequestInit, retries = 2): Promise<Response> {
  let lastError: unknown
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fetch(url, init)
    } catch (err) {
      lastError = err
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)))
      }
    }
  }
  throw lastError
}

export async function apiRequest(options: {
  method: string
  path: string
  token?: string
  body?: unknown
  baseUrl?: string
}): Promise<ApiResult> {
  const config = getConfig()
  const baseUrl = options.baseUrl ?? config.apiBaseUrl
  if (!baseUrl) {
    throw new Error('API_BASE_URL is not set. It is not inferred from BASE_URL.')
  }
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (options.body !== undefined) headers['Content-Type'] = 'application/json'
  if (options.token) headers.Authorization = `Bearer ${options.token}`
  const response = await fetchWithRetry(new URL(options.path, `${baseUrl}/`), {
    method: options.method,
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  })
  const raw = await response.text()
  const text = redact(raw).slice(0, 4000)
  let json: Record<string, unknown> | null = null
  try {
    const parsed = JSON.parse(raw) as unknown
    if (parsed && typeof parsed === 'object') json = parsed as Record<string, unknown>
  } catch {
    json = null
  }
  return { status: response.status, ok: response.ok, json, text }
}

export function errorCode(result: ApiResult): string {
  const error = result.json?.error
  if (error && typeof error === 'object' && 'code' in error) {
    return String((error as { code?: unknown }).code ?? '')
  }
  return ''
}

export async function probe(url: string, timeoutMs = 25000): Promise<boolean> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const response = await fetchWithRetry(url, { signal: controller.signal, redirect: 'follow' }, 1)
    return response.status > 0
  } catch (error) {
    console.error(`[probe error] ${url}:`, error)
    return false
  } finally {
    clearTimeout(timer)
  }
}
