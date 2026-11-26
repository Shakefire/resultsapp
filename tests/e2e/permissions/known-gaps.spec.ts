import { apiRequest, errorCode } from '../helpers/api'
import { expect, test } from '../helpers/fixtures'
import { notImplemented, requireApi, tag } from '../helpers/guard'

test('forensics remains a 501 boundary', async ({}, testInfo) => {
  tag(testInfo, 'permissions', 'anonymous')
  const baseUrl = await requireApi()
  const result = await apiRequest({ baseUrl, method: 'GET', path: '/api/v2/forensics/cases' })
  expect(result.status, result.text).toBe(501)
  expect(errorCode(result)).toBe('PHASE_BOUNDARY_RESTRICTION')
  notImplemented('GET /api/v2/forensics/cases returned 501 PHASE_BOUNDARY_RESTRICTION.')
})

test('constituencies have no HTTP write route', async ({}, testInfo) => {
  tag(testInfo, 'permissions', 'anonymous')
  const baseUrl = await requireApi()
  const result = await apiRequest({
    baseUrl,
    method: 'POST',
    path: '/api/v2/constituencies',
    body: { name: 'e2e-gap' },
  })
  expect(result.status, result.text).toBe(404)
  notImplemented('POST /api/v2/constituencies returned 404. The table has no HTTP write routes.')
})

test('notifications have no HTTP route', async ({}, testInfo) => {
  tag(testInfo, 'permissions', 'anonymous')
  const baseUrl = await requireApi()
  const result = await apiRequest({ baseUrl, method: 'GET', path: '/api/v2/notifications' })
  expect(result.status, result.text).toBe(404)
  notImplemented(
    'GET /api/v2/notifications returned 404. Notification rows are written internally and are not exposed.',
  )
})
