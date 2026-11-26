import { captureScreenshot, clickLabeled, fillFlutterInputs, waitForAppText } from '../helpers/browser'
import { expect, test } from '../helpers/fixtures'
import { block, requireApp, tag } from '../helpers/guard'
import { openSignedOut } from '../helpers/navigation'

test('splash resolves to the login screen', async ({ page }, testInfo) => {
  tag(testInfo, 'navigation', 'anonymous')
  const baseUrl = await requireApp()
  await openSignedOut(page, baseUrl)
  await waitForAppText(page, 'Sign in to record and submit official election results.')
  await captureScreenshot(page, testInfo, 'login')
})

test('forgot password explains that self-service reset is closed', async ({ page }, testInfo) => {
  tag(testInfo, 'navigation', 'anonymous')
  const baseUrl = await requireApp()
  await openSignedOut(page, baseUrl)
  await clickLabeled(page, 'Need Help Signing In?')
  await clickLabeled(page, 'Reset Request')
  await waitForAppText(page, 'Forgot Password')
  await fillFlutterInputs(page, ['admin.super'])
  await clickLabeled(page, 'VIEW INSTRUCTIONS')
  await waitForAppText(page, 'Administrator-Controlled Password Recovery')
  await waitForAppText(page, /public password self-reset is disabled/i)
  await captureScreenshot(page, testInfo, 'forgot-password')
})

test('access denied is not addressable from Chrome', async ({}, testInfo) => {
  tag(testInfo, 'navigation', 'anonymous')
  block(
    'AppRouter shows "Your account is not authorized for this action." only after an in-app guard. Flutter web has no path URL strategy, and no signed-out control opens that screen.',
  )
})

test('unknown route is not addressable from Chrome', async ({}, testInfo) => {
  tag(testInfo, 'navigation', 'anonymous')
  block(
    'AppRouter renders "Route not found" for unknown names. Flutter web has no path URL strategy, so Chrome cannot open an unknown route without changing the app.',
  )
})
