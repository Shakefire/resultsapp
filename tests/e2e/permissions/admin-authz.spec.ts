import { apiRequest, errorCode } from '../helpers/api'
import { loginRole } from '../helpers/auth'
import { ROLES } from '../helpers/env'
import { expect, test } from '../helpers/fixtures'
import { requireApi, requireCredential, tag } from '../helpers/guard'

test('admin and role catalogs reject a missing token', async ({}, testInfo) => {
  tag(testInfo, 'permissions', 'anonymous')
  const baseUrl = await requireApi()
  for (const path of ['/api/v2/admin/overview', '/api/v2/admin/audit-logs', '/api/v2/roles']) {
    const result = await apiRequest({ baseUrl, method: 'GET', path })
    expect(result.status, `${path} ${result.text}`).toBe(401)
    expect(errorCode(result)).toBe('UNAUTHORIZED')
  }
})

for (const role of ROLES) {
  test(`${role} cannot read the audit log unless super admin`, async ({}, testInfo) => {
    tag(testInfo, 'permissions', role)
    requireCredential(role)
    const session = await loginRole(role)
    const result = await apiRequest({
      method: 'GET',
      path: '/api/v2/admin/audit-logs',
      token: session.token,
    })
    if (role === 'SUPER_ADMIN') {
      expect(result.status, result.text).toBe(200)
      expect(result.json?.success).toBe(true)
      return
    }
    expect(result.status, result.text).toBe(403)
    expect(errorCode(result)).toBe('FORBIDDEN_ROLE')
  })
}
