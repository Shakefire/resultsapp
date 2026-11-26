import { test as base, expect } from '@playwright/test'
import { cleanupSessions } from './cleanup'
import { createDiagnostics, redact, type Diagnostics } from './diagnostics'

export const test = base.extend<{ diagnostics: Diagnostics }>({
  diagnostics: async ({ page }, use, testInfo) => {
    const diagnostics = createDiagnostics()
    page.on('console', (message) => {
      if (message.type() === 'error' || message.type() === 'warning') {
        diagnostics.consoleMessages.push(`[${message.type()}] ${redact(message.text())}`)
      }
    })
    page.on('pageerror', (error) => {
      diagnostics.pageErrors.push(redact(error.message))
    })
    page.on('response', async (response) => {
      if (response.status() < 400) return
      let body = ''
      try {
        body = redact(await response.text()).slice(0, 2000)
      } catch {
        body = ''
      }
      diagnostics.httpFailures.push({
        status: response.status(),
        method: response.request().method(),
        url: response.url(),
        body,
      })
    })
    await use(diagnostics)
    await testInfo.attach('diagnostics', {
      body: JSON.stringify(diagnostics, null, 2),
      contentType: 'application/json',
    })
  },
})

test.afterAll(async () => {
  await cleanupSessions()
})

export { expect }
