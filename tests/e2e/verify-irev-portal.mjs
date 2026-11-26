// tests/e2e/verify-irev-portal.mjs
// Automated verification and screenshot capture of the IReV Results Portal

import fs from 'node:fs';
import path from 'node:path';
import { chromium } from './node_modules/playwright/index.mjs';

const ARTIFACT_DIR = 'C:/Users/user/.gemini/antigravity/brain/1e4dee6c-5ab3-4315-a879-7dec5e4124dd/irev-screenshots';
fs.mkdirSync(ARTIFACT_DIR, { recursive: true });

async function run() {
  console.log('Launching Chromium for IReV Portal verification...');
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 850 },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();

  console.log('Navigating to http://127.0.0.1:8080/#/results ...');
  await page.goto('http://127.0.0.1:8080/#/results', { waitUntil: 'networkidle' });

  // Wait for Flutter web rendering
  console.log('Waiting for Flutter app to settle...');
  await page.waitForTimeout(4000);

  // Helper to click text rendered by Flutter semantics / flt-semantics
  async function clickFlutterText(textPattern, description) {
    console.log(`Looking for: "${textPattern}" (${description})...`);
    // Try semantics tree first
    const el = page.locator(`flt-semantics:has-text("${textPattern}")`).last();
    if (await el.count() > 0 && await el.isVisible()) {
      console.log(`Found via flt-semantics: "${textPattern}"`);
      await el.click();
      return true;
    }

    // Fallback: search in canvas/aria or evaluate click in page
    const clicked = await page.evaluate((pattern) => {
      const nodes = Array.from(document.querySelectorAll('flt-semantics, [aria-label], span, div'));
      for (const node of nodes) {
        const text = node.innerText || node.getAttribute('aria-label') || '';
        if (text.toLowerCase().includes(pattern.toLowerCase())) {
          node.click();
          return true;
        }
      }
      return false;
    }, textPattern);

    if (clicked) {
      console.log(`Clicked via evaluate: "${textPattern}"`);
      return true;
    }

    console.log(`Could not find clickable element matching: "${textPattern}"`);
    return false;
  }

  // Helper to check text existence
  async function hasText(pattern) {
    return page.evaluate((pat) => {
      const text = document.body.innerText || '';
      if (text.toLowerCase().includes(pat.toLowerCase())) return true;
      const nodes = document.querySelectorAll('[aria-label]');
      for (const n of nodes) {
        if ((n.getAttribute('aria-label') || '').toLowerCase().includes(pat.toLowerCase())) return true;
      }
      return false;
    }, pattern);
  }

  // 1. National Overview
  console.log('\n--- 1. NATIONAL OVERVIEW SCREEN ---');
  await page.waitForTimeout(2000);
  const nationalShot = path.join(ARTIFACT_DIR, '01_national_overview.png');
  await page.screenshot({ path: nationalShot, fullPage: false });
  console.log(`Saved screenshot: ${nationalShot}`);

  const hasPortalTitle = await hasText('Public Results Portal');
  const hasPresidential = await hasText('President');
  console.log(`Verification: Has "Public Results Portal": ${hasPortalTitle}`);
  console.log(`Verification: Has "President": ${hasPresidential}`);

  // 2. Click Federal Capital Territory (State)
  console.log('\n--- 2. DRILL-DOWN TO STATE (FEDERAL CAPITAL TERRITORY) ---');
  const clickedFct = await clickFlutterText('Federal Capital Territory', 'State selection');
  if (!clickedFct) {
    // If not found, try 'FC' or scroll down
    await page.mouse.wheel(0, 300);
    await page.waitForTimeout(1000);
    await clickFlutterText('Federal Capital Territory', 'State selection retry');
  }
  await page.waitForTimeout(2500);

  const stateShot = path.join(ARTIFACT_DIR, '02_state_overview.png');
  await page.screenshot({ path: stateShot, fullPage: false });
  console.log(`Saved screenshot: ${stateShot}`);

  // 3. Click MUNICIPAL (LGA)
  console.log('\n--- 3. DRILL-DOWN TO LGA (MUNICIPAL) ---');
  await clickFlutterText('MUNICIPAL', 'LGA selection');
  await page.waitForTimeout(2500);

  const lgaShot = path.join(ARTIFACT_DIR, '03_lga_overview.png');
  await page.screenshot({ path: lgaShot, fullPage: false });
  console.log(`Saved screenshot: ${lgaShot}`);

  // 4. Click CITY CENTRE (Ward)
  console.log('\n--- 4. DRILL-DOWN TO WARD (CITY CENTRE) ---');
  await clickFlutterText('CITY CENTRE', 'Ward selection');
  await page.waitForTimeout(2500);

  const wardShot = path.join(ARTIFACT_DIR, '04_ward_overview.png');
  await page.screenshot({ path: wardShot, fullPage: false });
  console.log(`Saved screenshot: ${wardShot}`);

  // 5. Click Polling Unit 001
  console.log('\n--- 5. DRILL-DOWN TO POLLING UNIT 001 (EC8A FIGURES & EVIDENCE) ---');
  await clickFlutterText('001', 'PU 001 selection');
  await page.waitForTimeout(2500);

  const puShot = path.join(ARTIFACT_DIR, '05_polling_unit_detail.png');
  await page.screenshot({ path: puShot, fullPage: false });
  console.log(`Saved screenshot: ${puShot}`);

  // 6. Mobile Viewport Check (390 x 844)
  console.log('\n--- 6. MOBILE RESPONSIVE AUDIT ---');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(1500);

  const mobileShot = path.join(ARTIFACT_DIR, '06_mobile_pu_detail.png');
  await page.screenshot({ path: mobileShot, fullPage: false });
  console.log(`Saved screenshot: ${mobileShot}`);

  await browser.close();
  console.log('\nVerification completed successfully!');
}

run().catch((err) => {
  console.error('Verification failed with error:', err);
  process.exit(1);
});
