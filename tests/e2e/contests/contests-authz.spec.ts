import { apiRequest, errorCode } from '../helpers/api'
import { expect, test } from '../helpers/fixtures'
import { requireApi, tag } from '../helpers/guard'

test('contest and candidate lists reject a missing token', async ({}, testInfo) => {
  tag(testInfo, 'contests', 'anonymous')
  const baseUrl = await requireApi()
  for (const path of ['/api/v2/contests', '/api/v2/candidates']) {
    const result = await apiRequest({ baseUrl, method: 'GET', path })
    expect(result.status, `${path} ${result.text}`).toBe(401)
    expect(errorCode(result)).toBe('UNAUTHORIZED')
  }
})
