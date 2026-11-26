import { setDefaultResultOrder } from 'node:dns'
import { defineConfig } from '@playwright/test'
import { getConfig, loadEnvFile } from './helpers/env'

try {
  setDefaultResultOrder('ipv4first')
} catch {}

loadEnvFile()
const config = getConfig()

export default defineConfig({
  testDir: '.',
  testMatch: '**/*.spec.ts',
  outputDir: 'artifacts/test-results',
  timeout: 180000,
  expect: { timeout: 20000 },
  fullyParallel: false,
  workers: 1,
  forbidOnly: true,
  retries: 0,
  reporter: [
    ['list'],
    ['html', { outputFolder: 'artifacts/playwright-report', open: 'never' }],
    ['./helpers/consolidated-reporter.ts'],
  ],
  use: {
    channel: 'chrome',
    headless: config.headless,
    viewport: { width: 1440, height: 900 },
    baseURL: config.baseUrl ?? undefined,
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    trace: 'retain-on-failure',
    actionTimeout: 20000,
    navigationTimeout: 60000,
  },
})
