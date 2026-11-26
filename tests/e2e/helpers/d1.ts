import { execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
import { delimiter, resolve } from 'node:path'
import { promisify } from 'node:util'
import { e2eDirectory, getConfig } from './env'

const execFileAsync = promisify(execFile)

const READ_ONLY = /^\s*(select|with|pragma)\b/i

/**
 * Opt-in read of the local Wrangler D1 database.
 * Refuses production, refuses --remote, and refuses anything other than one SELECT/WITH/PRAGMA.
 */
export async function readLocalD1(sql: string): Promise<unknown> {
  const config = getConfig()
  if (!config.d1Read) {
    throw new Error('D1 reads are opt-in. Set E2E_D1_READ=true to compare API reads with local D1.')
  }
  if (config.testEnv !== 'local' && config.testEnv !== 'staging') {
    throw new Error('D1 reads are refused unless TEST_ENV is local or staging.')
  }
  const statement = sql.trim()
  if (!READ_ONLY.test(statement) || statement.includes(';')) {
    throw new Error('D1 helper accepts one read-only SELECT, WITH, or PRAGMA and does not write.')
  }
  const backendDir = resolve(e2eDirectory(), '..', '..', 'backend')
  const database =
    config.testEnv === 'staging' ? 'electoral-results-v2-staging' : 'electoral-results-v2'
  const args = ['d1', 'execute', database]
  if (config.testEnv === 'staging') args.push('--env', 'staging')
  args.push('--local', '--json', '--command', statement)
  if (args.includes('--remote')) {
    throw new Error('Refusing to add --remote to a D1 read.')
  }
  const command = resolveWrangler(backendDir)
  const { stdout } = await execFileAsync(command.file, [...command.prefix, ...args], {
    cwd: backendDir,
    timeout: 60000,
    windowsHide: true,
  })
  return JSON.parse(stdout)
}

function resolveWrangler(backendDir: string): { file: string; prefix: string[] } {
  const local = resolve(backendDir, 'node_modules', 'wrangler', 'bin', 'wrangler.js')
  if (existsSync(local)) return { file: process.execPath, prefix: [local] }
  const pathParts = (process.env.PATH || '').split(delimiter)
  for (const part of pathParts) {
    const candidate = resolve(part, process.platform === 'win32' ? 'wrangler.cmd' : 'wrangler')
    if (existsSync(candidate)) return { file: candidate, prefix: [] }
  }
  return { file: process.platform === 'win32' ? 'npx.cmd' : 'npx', prefix: ['wrangler'] }
}
