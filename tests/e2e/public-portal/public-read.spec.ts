import { apiRequest } from '../helpers/api'
import { expect, test } from '../helpers/fixtures'
import { requireApi, tag } from '../helpers/guard'

test('public summary, elections, and unpublished export are readable without a session', async ({}, testInfo) => {
  tag(testInfo, 'public-portal', 'anonymous')
  const baseUrl = await requireApi()
  const summary = await apiRequest({
    baseUrl,
    method: 'GET',
    path: '/api/v2/public/results/summary',
  })
  const elections = await apiRequest({
    baseUrl,
    method: 'GET',
    path: '/api/v2/public/results/elections',
  })
  const missing = await apiRequest({
    baseUrl,
    method: 'GET',
    path: '/api/v2/public/results/e2e-gap/export?format=json',
  })
  expect(summary.status, summary.text).toBe(200)
  expect(summary.json?.success).toBe(true)
  expect(elections.status, elections.text).toBe(200)
  expect(elections.json?.success).toBe(true)
  expect(missing.status, missing.text).toBe(404)
})
