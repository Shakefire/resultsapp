import { apiRequest, errorCode } from '../helpers/api'
import { expect, test } from '../helpers/fixtures'
import { requireApi, tag } from '../helpers/guard'

test('collation overview and anomalies reject a missing token', async ({}, testInfo) => {
  tag(testInfo, 'collation', 'anonymous')
  const baseUrl = await requireApi()
  for (const path of ['/api/v2/collation/overview', '/api/v2/collation/anomalies']) {
    const result = await apiRequest({ baseUrl, method: 'GET', path })
    expect(result.status, `${path} ${result.text}`).toBe(401)
    expect(errorCode(result)).toBe('UNAUTHORIZED')
  }
})
