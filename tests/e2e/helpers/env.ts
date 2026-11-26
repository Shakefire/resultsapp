import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

export const ROLES = [
  'SUPER_ADMIN',
  'STATE_ADMIN',
  'LGA_ADMIN',
  'WARD_SUPERVISOR',
  'ELECTION_OFFICER',
] as const

export type RoleName = (typeof ROLES)[number]
export type TestEnvName = 'local' | 'staging' | 'production'

export type RoleCredential = {
  loginId: string
  password: string
}

export type E2EConfig = {
  baseUrl: string | null
  apiBaseUrl: string | null
  testEnv: TestEnvName | null
  browser: 'chrome'
  headless: boolean
  d1Read: boolean
  credentials: Record<RoleName, RoleCredential | null>
  credentialProblems: Partial<Record<RoleName, string>>
}

function locateE2eRoot(): string {
  const cwd = process.cwd()
  if (existsSync(resolve(cwd, 'playwright.config.ts'))) return cwd
  const nested = resolve(cwd, 'tests', 'e2e')
  if (existsSync(resolve(nested, 'playwright.config.ts'))) return nested
  return cwd
}

const e2eRoot = locateE2eRoot()

let loaded = false

export function e2eDirectory(): string {
  return e2eRoot
}

export function loadEnvFile(): void {
  if (loaded) return
  loaded = true
  const filePath = resolve(e2eRoot, '.env')
  if (!existsSync(filePath)) return
  const text = readFileSync(filePath, 'utf8')
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const eq = trimmed.indexOf('=')
    if (eq <= 0) continue
    const key = trimmed.slice(0, eq).trim()
    let value = trimmed.slice(eq + 1).trim()
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1)
    }
    if (process.env[key] === undefined) process.env[key] = value
  }
}

function emptyToNull(value: string | undefined): string | null {
  const trimmed = value?.trim() ?? ''
  return trimmed.length > 0 ? trimmed.replace(/\/$/, '') : null
}

function readCredential(role: RoleName): {
  credential: RoleCredential | null
  problem?: string
} {
  const loginKey = `TEST_USER_${role}_LOGIN_ID`
  const passwordKey = `TEST_USER_${role}_PASSWORD`
  const loginId = process.env[loginKey]?.trim() ?? ''
  const password = process.env[passwordKey] ?? ''
  if (!loginId && !password) return { credential: null }
  if (!loginId || !password) {
    return {
      credential: null,
      problem: `${loginKey} and ${passwordKey} must both be set`,
    }
  }
  return { credential: { loginId, password } }
}

export function getConfig(): E2EConfig {
  loadEnvFile()
  const browser = (process.env.BROWSER || 'chrome').trim().toLowerCase()
  if (browser !== 'chrome') {
    throw new Error('BROWSER must be chrome. This harness launches Google Chrome.')
  }
  const testEnvRaw = (process.env.TEST_ENV || '').trim().toLowerCase()
  if (
    testEnvRaw &&
    testEnvRaw !== 'local' &&
    testEnvRaw !== 'staging' &&
    testEnvRaw !== 'production'
  ) {
    throw new Error('TEST_ENV must be local, staging, or production.')
  }
  const headlessRaw = (process.env.HEADLESS || 'true').trim().toLowerCase()
  const credentials = {} as Record<RoleName, RoleCredential | null>
  const credentialProblems: Partial<Record<RoleName, string>> = {}
  for (const role of ROLES) {
    const read = readCredential(role)
    credentials[role] = read.credential
    if (read.problem) credentialProblems[role] = read.problem
  }
  return {
    baseUrl: emptyToNull(process.env.BASE_URL),
    apiBaseUrl: emptyToNull(process.env.API_BASE_URL),
    testEnv: (testEnvRaw || null) as TestEnvName | null,
    browser: 'chrome',
    headless: !['false', '0', 'no'].includes(headlessRaw),
    d1Read: (process.env.E2E_D1_READ || '').trim().toLowerCase() === 'true',
    credentials,
    credentialProblems,
  }
}

export function configuredRoles(config: E2EConfig = getConfig()): RoleName[] {
  return ROLES.filter((role) => config.credentials[role])
}
