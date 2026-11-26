import { apiRequest, errorCode } from '../helpers/api'
import { assertSessionWindow, loginRole, logoutRole } from '../helpers/auth'
import { ROLES } from '../helpers/env'
import { expect, test } from '../helpers/fixtures'
import { requireCredential, tag } from '../helpers/guard'

for (const role of ROLES) {
  test(`${role} session lasts 24 hours and logout revokes it`, async ({}, testInfo) => {
    tag(testInfo, 'auth', role)
    requireCredential(role)
    const session = await loginRole(role)
    assertSessionWindow(session.expiresAt)
    const me = await apiRequest({ method: 'GET', path: '/api/v2/auth/me', token: session.token })
    expect(me.status, me.text).toBe(200)
    expect(JSON.stringify(me.json)).not.toContain(session.token)
    await logoutRole(role)
    const revoked = await apiRequest({
      method: 'GET',
      path: '/api/v2/auth/me',
      token: session.token,
    })
    expect(revoked.status, revoked.text).toBe(401)
    expect(['UNAUTHORIZED', 'INVALID_SESSION', 'SESSION_EXPIRED']).toContain(errorCode(revoked))
  })
}
