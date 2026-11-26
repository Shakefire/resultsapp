import { apiRequest, errorCode } from '../helpers/api'
import { expect, test } from '../helpers/fixtures'
import { notImplemented, requireApi, tag } from '../helpers/guard'

test('sync pull rejects a missing token', async ({}, testInfo) => {
  tag(testInfo, 'sync', 'anonymous')
  const baseUrl = await requireApi()
  const result = await apiRequest({ baseUrl, method: 'GET', path: '/api/v2/sync/pull' })
  expect(result.status, result.text).toBe(401)
  expect(errorCode(result)).toBe('UNAUTHORIZED')
})

test('on-device sqflite sync is not exercised in Chrome', async ({}, testInfo) => {
  tag(testInfo, 'sync', 'anonymous')
  notImplemented(
    'Offline sync uses sqflite on the device. Chrome does not run that database, and this harness does not pretend a sync completed.',
  )
})
