import { revokeAllSessions } from './auth'

export async function cleanupSessions(): Promise<void> {
  await revokeAllSessions()
}
