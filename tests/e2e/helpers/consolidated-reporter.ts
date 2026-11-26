import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { FullResult, Reporter, TestCase, TestResult } from '@playwright/test/reporter'
import { knownGaps } from './gaps'

type Row = {
  title: string
  feature: string
  environment: string
  role: string
  result: string
  failure: string
  screenshots: string[]
  traces: string[]
  consoleErrors: string
  apiErrors: string
  correction: string
}

class ConsolidatedReporter implements Reporter {
  private readonly rows: Row[] = []

  onTestEnd(test: TestCase, result: TestResult): void {
    const feature = annotation(test, 'feature') || test.parent.title
    const environment = annotation(test, 'environment') || 'unset'
    const role = annotation(test, 'role') || 'anonymous'
    const disposition = classify(result)
    const failure = failureText(result)
    const diagnostics = readDiagnostics(result)
    this.rows.push({
      title: test.title,
      feature,
      environment,
      role,
      result: disposition,
      failure,
      screenshots: result.attachments
        .filter((item) => item.contentType?.startsWith('image/') && item.path)
        .map((item) => item.path as string),
      traces: result.attachments
        .filter((item) => item.name === 'trace' && item.path)
        .map((item) => item.path as string),
      consoleErrors: diagnostics.console,
      apiErrors: diagnostics.http,
      correction: recommend(disposition, failure),
    })
  }

  async onEnd(result: FullResult): Promise<void> {
    const directory = resolve(process.cwd(), 'artifacts')
    mkdirSync(directory, { recursive: true })
    const payload = {
      status: result.status,
      generatedAt: new Date().toISOString(),
      counts: countRows(this.rows),
      tests: this.rows,
      gaps: knownGaps,
    }
    writeFileSync(resolve(directory, 'e2e-report.json'), JSON.stringify(payload, null, 2))
    writeFileSync(resolve(directory, 'e2e-report.md'), renderMarkdown(payload))
  }
}

function annotation(test: TestCase, type: string): string {
  const found = test.annotations.filter((item) => item.type === type).map((item) => item.description || '')
  return found.filter(Boolean).at(-1) || ''
}

function classify(result: TestResult): string {
  const explicit = result.annotations?.find((item) => item.type === 'disposition')?.description
  if (explicit) return explicit
  const reason = failureText(result)
  if (result.status === 'passed') return 'PASS'
  if (reason.includes('NOT IMPLEMENTED')) return 'NOT IMPLEMENTED'
  if (reason.includes('BLOCKED')) return 'BLOCKED'
  if (result.status === 'skipped') return 'BLOCKED'
  return 'FAIL'
}

function failureText(result: TestResult): string {
  const parts = result.errors.map((error) => error.message || '').filter(Boolean)
  if (parts.length === 0 && result.error?.message) parts.push(result.error.message)
  return parts.join('\n').replace(/\u001b\[[0-9;]*m/g, '').slice(0, 2000)
}

function readDiagnostics(result: TestResult): { console: string; http: string } {
  const attachment = result.attachments.find((item) => item.name === 'diagnostics')
  if (!attachment?.body) return { console: '', http: '' }
  try {
    const parsed = JSON.parse(attachment.body.toString()) as {
      consoleMessages?: string[]
      pageErrors?: string[]
      httpFailures?: Array<{ status: number; method: string; url: string; body: string }>
    }
    const consoleText = [...(parsed.pageErrors || []), ...(parsed.consoleMessages || [])].join('\n')
    const http = (parsed.httpFailures || [])
      .map((item) => `${item.status} ${item.method} ${item.url} ${item.body}`.trim())
      .join('\n')
    return { console: consoleText.slice(0, 2000), http: http.slice(0, 2000) }
  } catch {
    return { console: '', http: '' }
  }
}

function recommend(result: string, failure: string): string {
  if (result === 'PASS') return 'None.'
  if (failure.includes('BASE_URL')) {
    return 'Start Flutter web with the existing flutter run -d web-server command and set BASE_URL to that origin.'
  }
  if (failure.includes('API_BASE_URL')) {
    return 'Start the existing backend dev server (npm run dev in backend) and set API_BASE_URL. Do not point it at production for writes.'
  }
  if (failure.includes('TEST_USER_')) {
    return 'Set the named TEST_USER variables in the environment or tests/e2e/.env. Do not commit them or create production accounts.'
  }
  if (failure.includes('production')) {
    return 'Run the check with TEST_ENV=local or TEST_ENV=staging. Production stays read-only.'
  }
  if (result === 'NOT IMPLEMENTED') {
    return 'This is a product gap. Do not treat the test as coverage of a working feature.'
  }
  if (failure.includes('E2E_D1_READ')) {
    return 'Set E2E_D1_READ=true only for a local or staging database. The helper never passes --remote.'
  }
  return 'Use the screenshot, trace, console errors, and HTTP body attached to this test.'
}

function countRows(rows: Row[]): Record<string, number> {
  return rows.reduce<Record<string, number>>((counts, row) => {
    counts[row.result] = (counts[row.result] || 0) + 1
    return counts
  }, {})
}

function renderMarkdown(payload: {
  status: string
  generatedAt: string
  counts: Record<string, number>
  tests: Row[]
  gaps: typeof knownGaps
}): string {
  const lines = [
    '# End-to-end run',
    '',
    `Playwright status: ${payload.status}`,
    `Generated: ${payload.generatedAt}`,
    `Counts: ${JSON.stringify(payload.counts)}`,
    '',
    '| Test | Feature | Environment | Role | Result | Failure | Correction |',
    '| --- | --- | --- | --- | --- | --- | --- |',
  ]
  for (const row of payload.tests) {
    lines.push(
      `| ${cell(row.title)} | ${cell(row.feature)} | ${cell(row.environment)} | ${cell(row.role)} | ${row.result} | ${cell(row.failure)} | ${cell(row.correction)} |`,
    )
  }
  lines.push('', '## Artifacts', '')
  for (const row of payload.tests) {
    if (row.screenshots.length === 0 && row.traces.length === 0 && !row.consoleErrors && !row.apiErrors) {
      continue
    }
    lines.push(`### ${row.title}`, '')
    if (row.screenshots.length) lines.push(`- Screenshots: ${row.screenshots.join(', ')}`)
    if (row.traces.length) lines.push(`- Traces: ${row.traces.join(', ')}`)
    if (row.consoleErrors) lines.push(`- Console / page errors: ${row.consoleErrors}`)
    if (row.apiErrors) lines.push(`- Failed HTTP: ${row.apiErrors}`)
    lines.push('')
  }
  lines.push('## Known gaps (not passes)', '')
  for (const gap of payload.gaps) {
    lines.push(`- ${gap.id} (${gap.kind}): ${gap.detail}`)
  }
  lines.push('')
  return lines.join('\n')
}

function cell(value: string): string {
  return value.replace(/\|/g, '\\|').replace(/\n/g, ' ').slice(0, 400)
}

export default ConsolidatedReporter
