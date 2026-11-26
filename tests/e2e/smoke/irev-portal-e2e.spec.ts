// tests/e2e/smoke/irev-portal-e2e.spec.ts
// End-to-end browser verification of the IReV Results Portal
// Flow: Login Screen -> National Overview -> State (FCT) -> LGA (MUNICIPAL) -> Ward (CITY CENTRE) -> Polling Unit 001 (Form EC8A Figures & Evidence) -> Breadcrumbs -> Mobile Viewport

import { expect, test } from '../helpers/fixtures';
import { requireApp, tag } from '../helpers/guard';
import { openSignedOut } from '../helpers/navigation';
import { clickLabeled, waitForAppText, captureScreenshot } from '../helpers/browser';

test('IReV Results Portal — Full Electoral Hierarchy Drill-Down Verification', async ({ page }, testInfo) => {
  tag(testInfo, 'irev-portal', 'public');
  const baseUrl = await requireApp();
  await openSignedOut(page, baseUrl);

  // 1. Navigate to Public Results Portal from Login Screen
  console.log('1. Navigating to Public Results Portal...');
  await clickLabeled(page, 'View Published Results');
  await waitForAppText(page, 'Public Results Portal');
  await waitForAppText(page, 'President');
  await captureScreenshot(page, testInfo, '01_national_overview');

  // 2. Select State: Federal Capital Territory (at top of States tab)
  console.log('2. Selecting Federal Capital Territory...');
  await clickLabeled(page, 'Federal Capital Territory');
  await waitForAppText(page, 'Local Government Areas');
  await captureScreenshot(page, testInfo, '02_state_overview');

  // 3. Select LGA: MUNICIPAL
  console.log('3. Selecting MUNICIPAL LGA...');
  await clickLabeled(page, 'MUNICIPAL');
  await waitForAppText(page, 'Registration Areas / Wards');
  await captureScreenshot(page, testInfo, '03_lga_overview');

  // 4. Select Ward: CITY CENTRE
  console.log('4. Selecting CITY CENTRE Ward...');
  await clickLabeled(page, 'CITY CENTRE');
  await waitForAppText(page, 'RECEIVED');
  await waitForAppText(page, 'PU 001');
  await captureScreenshot(page, testInfo, '04_ward_overview');

  // 5. Select PU 001 to view Official Form EC8A Figures & Evidence
  console.log('5. Viewing Form EC8A for PU 001...');
  await clickLabeled(page, 'PU 001');
  await waitForAppText(page, 'OFFICIAL POLLING UNIT RETURN');
  await waitForAppText(page, 'Copy Confirmation Code');
  await captureScreenshot(page, testInfo, '05_pu_ec8a_figures_and_evidence');

  // 6. Verify Evidence Section (inspect full document or verify clean empty state)
  const fullContent = await page.locator('flt-semantics-host').innerText().catch(() => '');
  if (fullContent.includes('Tap to Inspect Full Document')) {
    console.log('6. Opening full screen document viewer...');
    await clickLabeled(page, 'Tap to Inspect Full Document');
    await waitForAppText(page, 'Form EC8A:');
    await captureScreenshot(page, testInfo, '06_full_screen_evidence_viewer');
    await clickLabeled(page, 'Close Document Viewer');
    await waitForAppText(page, 'OFFICIAL POLLING UNIT RETURN');
  } else {
    console.log('6. Document card safely indicates no evidence attached.');
    await waitForAppText(page, 'No uploaded EC8A document attached to this return.');
    await captureScreenshot(page, testInfo, '06_pu_evidence_status');
  }

  // 7. Test Breadcrumb Navigation back to State
  console.log('7. Testing Breadcrumb navigation back to State...');
  await page.getByRole('button', { name: 'Federal Capital Territory' }).click();
  await waitForAppText(page, 'Local Government Areas');
  await captureScreenshot(page, testInfo, '07_breadcrumb_navigation_back');

  // 8. Verify Mobile Viewport Responsiveness (390 x 844)
  console.log('8. Testing Mobile Viewport responsiveness...');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(600);
  await waitForAppText(page, 'Local Government Areas');
  await captureScreenshot(page, testInfo, '08_mobile_state_overview');
});
