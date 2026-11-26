import { apiRequest, errorCode } from '../helpers/api'
import { expect, test } from '../helpers/fixtures'
import { requireApi, tag } from '../helpers/guard'

test('publication admin list rejects a missing token', async ({}, testInfo) => {
  tag(testInfo, 'publication', 'anonymous')
  const baseUrl = await requireApi()
  const result = await apiRequest({
    baseUrl,
    method: 'GET',
    path: '/api/v2/admin/publications',
  })
  expect(result.status, result.text).toBe(401)
  expect(errorCode(result)).toBe('UNAUTHORIZED')
})

test('publishing a contest is not part of this harness', async ({}, testInfo) => {
  tag(testInfo, 'publication', 'anonymous')
  const baseUrl = await requireApi()
  const result = await apiRequest({
    baseUrl,
    method: 'POST',
    path: '/api/v2/admin/publications/e2e-gap/publish',
    body: {},
  })
  expect(result.status, result.text).toBe(401)
  expect(errorCode(result)).toBe('UNAUTHORIZED')
})
