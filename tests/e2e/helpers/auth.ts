import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import type { Page } from '@playwright/test'
import { apiRequest, errorCode } from './api'
import { e2eDirectory, getConfig, type RoleName } from './env'
import { requireCredential, refuseProduction } from './guard'

const SESSION_KEY = 'election.auth-session.v1'

export type Session = {
  role: RoleName
  token: string
  expiresAt: string
  mustChangePassword: boolean
  user: Record<string, unknown>
  assignments: Array<Record<string, unknown>>
}

const sessions = new Map<RoleName, Session>()

export function rememberedSession(role: RoleName): Session | undefined {
  return sessions.get(role)
}

export async function loginRole(role: RoleName): Promise<Session> {
  refuseProduction('Logging in creates a 24 hour session.')
  const existing = sessions.get(role)
  if (existing) return existing
  const config = getConfig()
  const credential = requireCredential(role)
  const result = await apiRequest({
    method: 'POST',
    path: '/api/v2/auth/login',
    body: { loginId: credential.loginId, password: credential.password },
  })
  const data = result.json?.data
  const token =
    data && typeof data === 'object' && 'token' in data ? String((data as { token?: unknown }).token ?? '') : ''
  if (result.status !== 200 || !token || !data || typeof data !== 'object') {
    throw new Error(
      `Login for ${role} failed with HTTP ${result.status} (${errorCode(result) || 'no error code'}).`,
    )
  }
  const payload = data as {
    expiresAt?: string
    user?: Record<string, unknown>
    assignments?: Array<Record<string, unknown>>
  }
  const session: Session = {
    role,
    token,
    expiresAt: String(payload.expiresAt ?? ''),
    mustChangePassword: payload.user?.mustChangePassword === true,
    user: payload.user ?? {},
    assignments: payload.assignments ?? [],
  }
  sessions.set(role, session)
  writeStorageState(session, config.baseUrl)
  return session
}

export function sessionPayload(session: Session): string {
  return JSON.stringify({
    token: session.token,
    user: session.user,
    assignments: session.assignments,
    loginTimestamp: new Date().toISOString(),
  })
}

function writeStorageState(session: Session, baseUrl: string | null): void {
  if (!baseUrl) return
  const filePath = resolve(e2eDirectory(), 'artifacts', 'storage', `${session.role}.json`)
  mkdirSync(dirname(filePath), { recursive: true })
  const state = {
    cookies: [],
    origins: [
      {
        origin: new URL(baseUrl).origin,
        localStorage: [{ name: SESSION_KEY, value: sessionPayload(session) }],
      },
    ],
  }
  writeFileSync(filePath, JSON.stringify(state))
}

export async function applySession(page: Page, session: Session): Promise<void> {
  const value = sessionPayload(session)
  await page.addInitScript(
    ({ key, stored }) => {
      window.localStorage.setItem(key, stored)
    },
    { key: SESSION_KEY, stored: value },
  )
}

export async function logoutRole(role: RoleName): Promise<void> {
  const session = sessions.get(role)
  if (!session) return
  sessions.delete(role)
  const config = getConfig()
  if (!config.apiBaseUrl || config.testEnv === 'production') return
  await apiRequest({
    method: 'POST',
    path: '/api/v2/auth/logout',
    token: session.token,
  }).catch(() => undefined)
}

export async function revokeAllSessions(): Promise<void> {
  const roles = [...sessions.keys()]
  for (const role of roles) {
    await logoutRole(role)
  }
}

export function assertSessionWindow(expiresAt: string): void {
  const expires = Date.parse(expiresAt)
  if (Number.isNaN(expires)) {
    throw new Error('Login response did not include a parseable expiresAt.')
  }
  const delta = expires - Date.now()
  const minimum = 23 * 60 * 60 * 1000
  const maximum = 25 * 60 * 60 * 1000
  if (delta < minimum || delta > maximum) {
    throw new Error('Login session expiry is not the expected 24 hour window.')
  }
}

export function activeRole(session: Session): string {
  const active = session.assignments.find((assignment) => assignment.isActive === true)
  return String(active?.role ?? '')
}
