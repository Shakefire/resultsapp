import { apiRequest, errorCode } from '../helpers/api'
import { loginRole } from '../helpers/auth'
import { configuredRoles } from '../helpers/env'
import { expect, test } from '../helpers/fixtures'
import { block, requireApi, tag } from '../helpers/guard'

test('election list rejects a missing token', async ({}, testInfo) => {
  tag(testInfo, 'elections', 'anonymous')
  const baseUrl = await requireApi()
  const result = await apiRequest({ baseUrl, method: 'GET', path: '/api/v2/elections' })
  expect(result.status, result.text).toBe(401)
  expect(errorCode(result)).toBe('UNAUTHORIZED')
})

test('an authenticated role can read elections', async ({}, testInfo) => {
  tag(testInfo, 'elections', 'authenticated')
  const roles = configuredRoles()
  if (roles.length === 0) {
    block('No TEST_USER credentials are set, so the election list was not read.')
  }
  const role = roles[0]
  testInfo.annotations.push({ type: 'role', description: role })
  const session = await loginRole(role)
  const result = await apiRequest({
    method: 'GET',
    path: '/api/v2/elections',
    token: session.token,
  })
  expect(result.status, result.text).toBe(200)
  expect(result.json?.success).toBe(true)
  expect(Array.isArray(result.json?.data)).toBe(true)
})
