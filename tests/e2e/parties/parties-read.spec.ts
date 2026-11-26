import { apiRequest, errorCode } from '../helpers/api'
import { expect, test } from '../helpers/fixtures'
import { requireApi, tag } from '../helpers/guard'

test('party registry is readable without a session', async ({}, testInfo) => {
  tag(testInfo, 'parties', 'anonymous')
  const baseUrl = await requireApi()
  const result = await apiRequest({ baseUrl, method: 'GET', path: '/api/v2/parties' })
  expect(result.status, result.text).toBe(200)
  expect(result.json?.success).toBe(true)
  expect(Array.isArray(result.json?.data)).toBe(true)
})

test('creating a party requires a bearer token', async ({}, testInfo) => {
  tag(testInfo, 'parties', 'anonymous')
  const baseUrl = await requireApi()
  const result = await apiRequest({
    baseUrl,
    method: 'POST',
    path: '/api/v2/parties',
    body: {},
  })
  expect(result.status, result.text).toBe(401)
  expect(errorCode(result)).toBe('UNAUTHORIZED')
})
