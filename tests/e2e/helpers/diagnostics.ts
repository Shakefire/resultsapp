const SECRET_PATTERN =
  /"(password|token|authorization|tokenHash|session_token|accessToken)"\s*:\s*"[^"]*"/gi

export function redact(value: string): string {
  return value
    .replace(SECRET_PATTERN, (match) => match.replace(/:\s*"[^"]*"/, ': "[redacted]"'))
    .replace(/Bearer\s+[A-Za-z0-9._~+/-]+=*/g, 'Bearer [redacted]')
}

export type HttpFailure = {
  status: number
  method: string
  url: string
  body: string
}

export type Diagnostics = {
  consoleMessages: string[]
  pageErrors: string[]
  httpFailures: HttpFailure[]
}

export function createDiagnostics(): Diagnostics {
  return { consoleMessages: [], pageErrors: [], httpFailures: [] }
}
