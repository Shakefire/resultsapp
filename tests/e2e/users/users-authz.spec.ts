import { apiRequest, errorCode } from '../helpers/api'
import { loginRole } from '../helpers/auth'
import { ROLES, type RoleName } from '../helpers/env'
import { expect, test } from '../helpers/fixtures'
import { requireApi, requireCredential, tag } from '../helpers/guard'

const ALLOWED = new Set<RoleName>(['SUPER_ADMIN', 'STATE_ADMIN', 'LGA_ADMIN'])

test('user list rejects a missing token', async ({}, testInfo) => {
  tag(testInfo, 'users', 'anonymous')
  const baseUrl = await requireApi()
  for (const path of ['/api/v2/users', '/api/v2/admin/users']) {
    const result = await apiRequest({ baseUrl, method: 'GET', path })
    expect(result.status, `${path} ${result.text}`).toBe(401)
    expect(errorCode(result)).toBe('UNAUTHORIZED')
  }
})

for (const role of ROLES) {
  test(`${role} user-list authorization`, async ({}, testInfo) => {
    tag(testInfo, 'users', role)
    requireCredential(role)
    const session = await loginRole(role)
    const result = await apiRequest({
      method: 'GET',
      path: '/api/v2/users',
      token: session.token,
    })
    if (ALLOWED.has(role)) {
      expect(result.status, result.text).toBe(200)
      expect(result.json?.success).toBe(true)
      return
    }
    expect(result.status, result.text).toBe(403)
    expect(errorCode(result)).toBe('FORBIDDEN_ROLE')
  })
}
