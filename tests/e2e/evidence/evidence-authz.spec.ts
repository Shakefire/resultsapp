import { apiRequest, errorCode } from '../helpers/api'
import { expect, test } from '../helpers/fixtures'
import { requireApi, tag } from '../helpers/guard'

test('evidence upload and download reject a missing token', async ({}, testInfo) => {
  tag(testInfo, 'evidence', 'anonymous')
  const baseUrl = await requireApi()
  const upload = await apiRequest({
    baseUrl,
    method: 'POST',
    path: '/api/v2/evidence/upload',
    body: {},
  })
  const read = await apiRequest({
    baseUrl,
    method: 'GET',
    path: '/api/v2/evidence/e2e-missing',
  })
  expect(upload.status, upload.text).toBe(401)
  expect(read.status, read.text).toBe(401)
  expect(errorCode(upload)).toBe('UNAUTHORIZED')
})
