import { apiRequest } from '../helpers/api'
import { expect, test } from '../helpers/fixtures'
import { requireApi, tag } from '../helpers/guard'

test('API health reports a healthy worker', async ({}, testInfo) => {
  tag(testInfo, 'smoke', 'anonymous')
  const baseUrl = await requireApi()
  const health = await apiRequest({ method: 'GET', path: '/health', baseUrl })
  const versioned = await apiRequest({ method: 'GET', path: '/api/v2/health', baseUrl })
  expect(health.status, health.text).toBe(200)
  expect(versioned.status, versioned.text).toBe(200)
  expect(health.json?.status).toBe('healthy')
  expect(health.json?.version).toBe('2.0.0')
  expect(versioned.json?.status).toBe('healthy')
})
