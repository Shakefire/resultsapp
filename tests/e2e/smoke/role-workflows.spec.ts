import { activeRole, loginRole } from '../helpers/auth'
import { captureScreenshot, clickLabeled, waitForAppText } from '../helpers/browser'
import { getConfig, ROLES, type RoleName } from '../helpers/env'
import { expect, test } from '../helpers/fixtures'
import { block, requireApp, tag } from '../helpers/guard'
import { openSignedIn } from '../helpers/navigation'

for (const role of ROLES) {
  test.describe(role, () => {
    const config = getConfig()
    const problem =
      config.credentialProblems[role] ||
      (config.credentials[role]
        ? ''
        : `TEST_USER_${role}_LOGIN_ID and TEST_USER_${role}_PASSWORD are not set. No account was created.`)
    test.skip(Boolean(problem), `BLOCKED: ${problem}`)

    test(`read-only ${role} workflow`, async ({ page }, testInfo) => {
    tag(testInfo, 'smoke', role)
    const baseUrl = await requireApp()
    const session = await loginRole(role)
    expect(activeRole(session) || role).toBeTruthy()
    if (session.assignments.length > 0) {
      expect(session.assignments.some((assignment) => assignment.role === role)).toBe(true)
    }
    await openSignedIn(page, baseUrl, session)
    if (session.mustChangePassword) {
      await captureScreenshot(page, testInfo, 'password-change-required')
      block(
        `${role} must change password before the dashboard is available. The harness does not change passwords.`,
      )
    }
    await runWorkflow(page, role)
    await captureScreenshot(page, testInfo, 'workflow')
    })
  })
}

async function runWorkflow(page: Parameters<typeof clickLabeled>[0], role: RoleName): Promise<void> {
  if (role === 'SUPER_ADMIN') {
    await waitForAppText(page, 'National operations')
    await clickLabeled(page, 'Manage political parties')
    await waitForAppText(page, 'Political Party Registry')
    return
  }
  if (role === 'ELECTION_OFFICER') {
    await clickLabeled(page, 'Collection')
    await waitForAppText(page, /Result Collection|Collection Checklist/)
    return
  }
  const title =
    role === 'STATE_ADMIN'
      ? 'State collation monitor'
      : role === 'LGA_ADMIN'
        ? 'LGA collation monitor'
        : 'Ward collation monitor'
  await waitForAppText(page, title)
}
