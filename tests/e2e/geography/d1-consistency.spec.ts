import { apiRequest } from '../helpers/api'
import { readLocalD1 } from '../helpers/d1'
import { getConfig } from '../helpers/env'
import { expect, test } from '../helpers/fixtures'
import { block, refuseProduction, requireApi, tag } from '../helpers/guard'

test('local D1 state count matches the geography API', async ({}, testInfo) => {
  tag(testInfo, 'geography', 'anonymous')
  refuseProduction('D1 reads are local or staging only.')
  const config = getConfig()
  if (!config.d1Read) {
    block('E2E_D1_READ is not true. D1 inspection stays opt-in and does not run SQL by default.')
  }
  const baseUrl = await requireApi()
  const states = await apiRequest({ baseUrl, method: 'GET', path: '/api/v2/geography/states' })
  expect(states.status, states.text).toBe(200)
  const apiCount = Number(states.json?.count)
  const raw = await readLocalD1('SELECT COUNT(*) AS total FROM states')
  const d1Count = extractCount(raw)
  expect(d1Count).toBe(apiCount)
})

function extractCount(raw: unknown): number {
  const text = JSON.stringify(raw)
  const match = text.match(/"total"\s*:\s*(\d+)/)
  if (!match) throw new Error('D1 read did not return a total count.')
  return Number(match[1])
}
