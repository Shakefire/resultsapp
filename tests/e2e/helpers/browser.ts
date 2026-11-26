import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import type { Page, TestInfo } from '@playwright/test'
import { expect } from '@playwright/test'
import { e2eDirectory } from './env'

export async function enableFlutterSemantics(page: Page): Promise<void> {
  const placeholder = page.locator('flt-semantics-placeholder')
  if (await placeholder.count()) {
    await placeholder.first().evaluate((el: HTMLElement) => el.click()).catch(() => undefined)
  }
  const enable = page.getByRole('button', { name: /enable accessibility/i })
  if (await enable.count()) {
    await enable.first().evaluate((el: HTMLElement) => el.click()).catch(() => undefined)
  }
  await page.waitForTimeout(400)
}

export async function openFlutterApp(page: Page, baseUrl: string): Promise<void> {
  await page.goto(baseUrl, { waitUntil: 'domcontentloaded', timeout: 60000 })
  try {
    await page.waitForSelector('flt-glass-pane, flutter-view, flt-semantics-placeholder', {
      state: 'attached',
      timeout: 15000,
    })
  } catch {
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 30000 })
    await page.waitForSelector('flt-glass-pane, flutter-view, flt-semantics-placeholder', {
      state: 'attached',
      timeout: 30000,
    })
  }
  await enableFlutterSemantics(page)
}

export async function waitForAppText(page: Page, text: string | RegExp): Promise<void> {
  await enableFlutterSemantics(page)
  if (typeof text === 'string') {
    await expect(page.locator('flt-semantics-host')).toContainText(text, { timeout: 60000 })
  } else {
    await expect(async () => {
      const content = await page.locator('flt-semantics-host').innerText().catch(() => '')
      expect(content).toMatch(text)
    }).toPass({ timeout: 60000 })
  }
}

export async function fillFlutterInputs(page: Page, values: string[]): Promise<void> {
  await enableFlutterSemantics(page)
  const inputs = page.locator('input:not([type="hidden"])')
  await expect(inputs.first()).toBeAttached({ timeout: 30000 })
  const count = await inputs.count()
  if (count < values.length) {
    throw new Error(
      `Flutter exposed ${count} text input(s); needed ${values.length}. Accessibility semantics may be off.`,
    )
  }
  for (let index = 0; index < values.length; index += 1) {
    const input = inputs.nth(index)
    await input.focus()
    await input.fill(values[index])
    await input.dispatchEvent('input')
    await input.dispatchEvent('change')
    await page.waitForTimeout(150)
  }
  await page.waitForTimeout(300)
}

export async function clickLabeled(page: Page, name: string): Promise<void> {
  await enableFlutterSemantics(page)
  const target = page
    .locator(`flt-semantics:has-text("${name}"), [aria-label*="${name}"], button:has-text("${name}")`)
    .last()
  if (await target.count()) {
    await target.evaluate((el: HTMLElement) => el.click()).catch(() => target.click({ force: true }))
    return
  }
  await page.getByText(name, { exact: true }).first().click({ force: true })
}

export async function captureScreenshot(
  page: Page,
  testInfo: TestInfo,
  name: string,
): Promise<string> {
  const directory = resolve(e2eDirectory(), 'artifacts', 'screenshots')
  mkdirSync(directory, { recursive: true })
  const filePath = resolve(directory, `${testInfo.title.replace(/[^\w.-]+/g, '_')}-${name}.png`)
  await page.screenshot({ path: filePath, fullPage: false })
  await testInfo.attach(name, { path: filePath, contentType: 'image/png' })
  return filePath
}

export const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 834, height: 1112 },
  { name: 'mobile', width: 390, height: 844 },
] as const
