import { apiRequest } from '../helpers/api'
import { expect, test } from '../helpers/fixtures'
import { requireApi, tag } from '../helpers/guard'

test('state list is public and paginates into LGAs when states exist', async ({}, testInfo) => {
  tag(testInfo, 'geography', 'anonymous')
  const baseUrl = await requireApi()
  const states = await apiRequest({ baseUrl, method: 'GET', path: '/api/v2/geography/states' })
  expect(states.status, states.text).toBe(200)
  expect(states.json?.success).toBe(true)
  const data = states.json?.data
  expect(Array.isArray(data)).toBe(true)
  const rows = data as Array<{ code?: string }>
  expect(typeof states.json?.count).toBe('number')
  if (rows.length === 0) return
  const stateCode = rows[0]?.code
  expect(stateCode).toBeTruthy()
  const lgas = await apiRequest({
    baseUrl,
    method: 'GET',
    path: `/api/v2/geography/states/${stateCode}/lgas`,
  })
  expect(lgas.status, lgas.text).toBe(200)
  expect(lgas.json?.success).toBe(true)
  expect(Array.isArray(lgas.json?.data)).toBe(true)
})
