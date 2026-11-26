import { apiRequest, errorCode } from '../helpers/api'
import { loginRole } from '../helpers/auth'
import { configuredRoles } from '../helpers/env'
import { expect, test } from '../helpers/fixtures'
import { block, notImplemented, requireApi, tag } from '../helpers/guard'

test('result decision route is not implemented', async ({}, testInfo) => {
  tag(testInfo, 'results', 'anonymous')
  const baseUrl = await requireApi()
  const path = '/api/v2/results/e2e-gap/decision'
  const anonymous = await apiRequest({
    baseUrl,
    method: 'POST',
    path,
    body: { action: 'approve' },
  })
  if (anonymous.status === 404) {
    notImplemented(`POST ${path} returned 404. Mobile still calls this route.`)
  }
  expect(anonymous.status, anonymous.text).toBe(401)
  const roles = configuredRoles()
  if (roles.length === 0) {
    block(
      'POST /api/v2/results/:id/decision returned 401. No test account is available to tell a missing route from an auth wall.',
    )
  }
  const session = await loginRole(roles[0])
  const authed = await apiRequest({
    method: 'POST',
    path,
    token: session.token,
    body: { action: 'approve' },
  })
  expect(authed.status, authed.text).toBe(404)
  expect(errorCode(authed)).not.toBe('')
  notImplemented(
    `Authenticated POST ${path} returned ${authed.status}. The results router does not implement decision.`,
  )
})
