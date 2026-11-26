import { apiRequest, errorCode } from '../helpers/api'
import { expect, test } from '../helpers/fixtures'
import { requireApi, tag } from '../helpers/guard'

test('result list and submission reject a missing token', async ({}, testInfo) => {
  tag(testInfo, 'results', 'anonymous')
  const baseUrl = await requireApi()
  const list = await apiRequest({ baseUrl, method: 'GET', path: '/api/v2/results' })
  const mine = await apiRequest({ baseUrl, method: 'GET', path: '/api/v2/results/my-submissions' })
  const submit = await apiRequest({
    baseUrl,
    method: 'POST',
    path: '/api/v2/results',
    body: {},
  })
  for (const result of [list, mine, submit]) {
    expect(result.status, result.text).toBe(401)
    expect(errorCode(result)).toBe('UNAUTHORIZED')
  }
})
