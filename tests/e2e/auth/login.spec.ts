import { apiRequest, errorCode } from '../helpers/api'
import { expect, test } from '../helpers/fixtures'
import { refuseProduction, requireApi, tag } from '../helpers/guard'

test('login rejects an unknown account', async ({}, testInfo) => {
  tag(testInfo, 'auth', 'anonymous')
  refuseProduction('A failed login writes an audit event.')
  const baseUrl = await requireApi()
  const result = await apiRequest({
    baseUrl,
    method: 'POST',
    path: '/api/v2/auth/login',
    body: { loginId: 'e2e-invalid-user', password: 'invalid-e2e-password' },
  })
  expect(result.status, result.text).toBe(401)
  expect(errorCode(result)).toBe('INVALID_CREDENTIALS')
  expect(result.text).not.toContain('invalid-e2e-password')
})

test('login requires loginId and password', async ({}, testInfo) => {
  tag(testInfo, 'auth', 'anonymous')
  refuseProduction('Login validation is exercised only off production.')
  const baseUrl = await requireApi()
  const result = await apiRequest({
    baseUrl,
    method: 'POST',
    path: '/api/v2/auth/login',
    body: {},
  })
  expect(result.status, result.text).toBe(400)
  expect(errorCode(result)).toBe('MISSING_FIELD')
})

test('public registration and password reset stay closed', async ({}, testInfo) => {
  tag(testInfo, 'auth', 'anonymous')
  const baseUrl = await requireApi()
  const register = await apiRequest({
    baseUrl,
    method: 'POST',
    path: '/api/v2/auth/register',
    body: {},
  })
  const forgot = await apiRequest({
    baseUrl,
    method: 'POST',
    path: '/api/v2/auth/forgot-password',
    body: {},
  })
  expect(register.status).toBe(403)
  expect(errorCode(register)).toBe('PUBLIC_REGISTRATION_FORBIDDEN')
  expect(forgot.status).toBe(403)
  expect(errorCode(forgot)).toBe('PUBLIC_PASSWORD_RESET_FORBIDDEN')
})

test('current user requires a bearer token', async ({}, testInfo) => {
  tag(testInfo, 'auth', 'anonymous')
  const baseUrl = await requireApi()
  const result = await apiRequest({ baseUrl, method: 'GET', path: '/api/v2/auth/me' })
  expect(result.status, result.text).toBe(401)
  expect(errorCode(result)).toBe('UNAUTHORIZED')
})
