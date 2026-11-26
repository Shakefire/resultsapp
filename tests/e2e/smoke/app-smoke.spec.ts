import { errorCode } from '../helpers/api'
import {
  captureScreenshot,
  clickLabeled,
  fillFlutterInputs,
  VIEWPORTS,
  waitForAppText,
} from '../helpers/browser'
import { expect, test } from '../helpers/fixtures'
import { getConfig } from '../helpers/env'
import { block, refuseProduction, requireApp, tag } from '../helpers/guard'
import { openPublicPortal, openSignedOut } from '../helpers/navigation'
import { redact } from '../helpers/diagnostics'

test('login screen renders at desktop, tablet, and mobile', async ({ page }, testInfo) => {
  tag(testInfo, 'smoke', 'anonymous')
  const baseUrl = await requireApp()
  await openSignedOut(page, baseUrl)
  for (const viewport of VIEWPORTS) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height })
    await waitForAppText(page, 'Election Results Collection')
    await waitForAppText(page, 'SIGN IN')
    await captureScreenshot(page, testInfo, viewport.name)
  }
})

test('invalid credentials are rejected by the login form and the API', async ({ page }, testInfo) => {
  tag(testInfo, 'smoke', 'anonymous')
  refuseProduction('Submitting login writes an audit event.')
  const baseUrl = await requireApp()
  const config = getConfig()
  if (!config.apiBaseUrl) {
    block('API_BASE_URL is not set, so the login response cannot be inspected.')
  }
  await openSignedOut(page, baseUrl)
  const loginId = 'e2e-invalid-user'
  const password = 'invalid-e2e-password'
  await fillFlutterInputs(page, [loginId, password])
  const responsePromise = page.waitForResponse(
    (response) =>
      response.url().includes('/api/v2/auth/login') && response.request().method() === 'POST',
    { timeout: 30000 },
  )
  const inputs = page.locator('input:not([type="hidden"])')
  await inputs.nth(1).press('Enter').catch(() => undefined)
  await clickLabeled(page, 'SIGN IN').catch(() => undefined)
  const response = await responsePromise
  const body = redact(await response.text())
  await testInfo.attach('auth-login-response', {
    body,
    contentType: 'application/json',
  })
  expect(response.status(), body).toBe(401)
  expect(body).toContain('INVALID_CREDENTIALS')
  await waitForAppText(page, 'Invalid User ID or Password.')
  await captureScreenshot(page, testInfo, 'invalid-login')
  expect(errorCode({ status: response.status(), ok: false, json: JSON.parse(body), text: body })).toBe(
    'INVALID_CREDENTIALS',
  )
})

test('public results portal opens without signing in', async ({ page }, testInfo) => {
  tag(testInfo, 'public-portal', 'anonymous')
  const baseUrl = await requireApp()
  await openSignedOut(page, baseUrl)
  await openPublicPortal(page)
  await captureScreenshot(page, testInfo, 'public-portal')
})
