import { test, type TestInfo } from '@playwright/test'
import { getConfig, type E2EConfig, type RoleName } from './env'
import { probe } from './api'

export function tag(testInfo: TestInfo, feature: string, role = 'anonymous'): void {
  const config = getConfig()
  testInfo.annotations.push({ type: 'feature', description: feature })
  testInfo.annotations.push({ type: 'role', description: role })
  testInfo.annotations.push({
    type: 'environment',
    description: config.testEnv ?? 'unset',
  })
}

export function block(reason: string): never {
  test.skip(true, `BLOCKED: ${reason}`)
  throw new Error(`BLOCKED: ${reason}`)
}

export function notImplemented(reason: string): never {
  test.skip(true, `NOT IMPLEMENTED: ${reason}`)
  throw new Error(`NOT IMPLEMENTED: ${reason}`)
}

export function requireTestEnv(): E2EConfig {
  const config = getConfig()
  if (!config.testEnv) {
    block('TEST_ENV must be local, staging, or production.')
  }
  return config
}

export function refuseProduction(reason: string): E2EConfig {
  const config = requireTestEnv()
  if (config.testEnv === 'production') {
    block(
      `TEST_ENV=production is limited to read-only smoke and the public portal. ${reason}`,
    )
  }
  return config
}

export async function requireApi(): Promise<string> {
  const config = requireTestEnv()
  if (!config.apiBaseUrl) {
    block('API_BASE_URL is not set. The harness does not fall back to BASE_URL or localhost.')
  }
  const reachable = await probe(`${config.apiBaseUrl}/health`)
  if (!reachable) {
    block(`API_BASE_URL did not respond at ${config.apiBaseUrl}/health.`)
  }
  return config.apiBaseUrl
}

export async function requireApp(): Promise<string> {
  const config = requireTestEnv()
  if (!config.baseUrl) {
    block('BASE_URL is not set. The harness does not assume a localhost Flutter server.')
  }
  const reachable = await probe(config.baseUrl)
  if (!reachable) {
    block(
      `BASE_URL did not respond at ${config.baseUrl}. Start the existing Flutter web server and point BASE_URL at it.`,
    )
  }
  return config.baseUrl
}

export function requireCredential(role: RoleName): { loginId: string; password: string } {
  const config = getConfig()
  const problem = config.credentialProblems[role]
  if (problem) block(problem)
  const credential = config.credentials[role]
  if (!credential) {
    block(
      `TEST_USER_${role}_LOGIN_ID and TEST_USER_${role}_PASSWORD are not set. No account was created.`,
    )
  }
  return credential
}
