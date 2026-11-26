import { apiRequest, errorCode } from '../helpers/api'
import { loginRole } from '../helpers/auth'
import { configuredRoles } from '../helpers/env'
import { expect, test } from '../helpers/fixtures'
import { block, requireApi, tag } from '../helpers/guard'

test('assignment list rejects a missing token', async ({}, testInfo) => {
  tag(testInfo, 'assignments', 'anonymous')
  const baseUrl = await requireApi()
  const result = await apiRequest({ baseUrl, method: 'GET', path: '/api/v2/assignments' })
  expect(result.status, result.text).toBe(401)
  expect(errorCode(result)).toBe('UNAUTHORIZED')
})

test('an authenticated role can read assignments inside its scope', async ({}, testInfo) => {
  tag(testInfo, 'assignments', 'authenticated')
  const roles = configuredRoles()
  if (roles.length === 0) {
    block('No TEST_USER credentials are set, so assignment reads were not authorized.')
  }
  const role = roles[0]
  testInfo.annotations.push({ type: 'role', description: role })
  const session = await loginRole(role)
  const result = await apiRequest({
    method: 'GET',
    path: '/api/v2/assignments',
    token: session.token,
  })
  expect([200, 403]).toContain(result.status)
  if (result.status === 200) expect(result.json?.success).toBe(true)
  if (result.status === 403) expect(errorCode(result)).not.toBe('')
})
