import type { Page } from '@playwright/test'
import { applySession, type Session } from './auth'
import { clickLabeled, openFlutterApp, waitForAppText } from './browser'

const ROLE_LANDMARK: Record<string, RegExp> = {
  SUPER_ADMIN: /National operations|Welcome,/,
  STATE_ADMIN: /State collation monitor/,
  LGA_ADMIN: /LGA collation monitor/,
  WARD_SUPERVISOR: /Ward collation monitor/,
  ELECTION_OFFICER: /Home|Collection|Result Collection/,
}

export function landmarkFor(role: string): RegExp {
  return ROLE_LANDMARK[role] ?? /Election Results Collection/
}

export async function openSignedOut(page: Page, baseUrl: string): Promise<void> {
  await openFlutterApp(page, baseUrl)
  await waitForAppText(page, /Election Results Collection|SMART ELECTORAL/)
  await waitForAppText(page, 'Election Results Collection')
}

export async function openSignedIn(page: Page, baseUrl: string, session: Session): Promise<void> {
  await applySession(page, session)
  await openFlutterApp(page, baseUrl)
  if (session.mustChangePassword) {
    await waitForAppText(page, /Reset Password|Election Results Collection/)
    return
  }
  await waitForAppText(page, landmarkFor(session.role))
}

export async function openPublicPortal(page: Page): Promise<void> {
  await clickLabeled(page, 'View Published Results')
  await waitForAppText(page, 'Public Results Portal')
}
