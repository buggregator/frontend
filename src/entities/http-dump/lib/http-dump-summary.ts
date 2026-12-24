import { formatDuration } from '@/shared/lib/formats/format-duration'
import type { EventSummary } from '@/shared/types'
import type { HttpDump } from '../types'
import { answerOf, requestTarget } from './use-http-dump/use-http-dump-event'

const answeredBy = ({ proxy, proxy_rule: rule, mock, replayed_from: replay, host }: HttpDump) => {
  if (rule && rule.action !== 'pass') return `by the proxy rule ${rule.rule_name}`
  if (proxy) return 'through the proxy'
  if (mock) return mock.forwarded ? 'passed on by the mock server' : 'answered by the mock server'
  return replay ? 'a replay' : host ? `sent to ${host}` : ''
}

export const httpDumpSummary = (payload: HttpDump): EventSummary => {
  const status = answerOf(payload)?.status_code
  // No answer at all, from the real API or the one the mock server asked.
  const error = payload.error || payload.mock?.forwarded?.error
  const took = payload.duration_ms
  return {
    kind: 'HTTP',
    title: `${payload.request.method} ${requestTarget(payload)}`,
    line: [
      answeredBy(payload),
      took != null && formatDuration(took, { unit: 'ms', style: 'compact' }),
      error
    ]
      .filter(Boolean)
      .join(', '),
    state: status ? String(status) : error ? 'no answer' : undefined,
    tone: error || (status ?? 0) >= 500 ? 'err' : (status ?? 0) >= 400 ? 'warn' : undefined
  }
}
