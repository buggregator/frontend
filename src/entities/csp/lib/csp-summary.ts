import type { EventSummary } from '@/shared/types'
import type { CspPayload } from '../types'
import { pageText, reportState, reportTitle } from './csp-report'

export const cspSummary = ({ reports }: CspPayload): EventSummary => {
  const [first, ...others] = reports ?? []
  if (!first) return { kind: 'Browser report', title: 'No reports', line: '' }
  const { text, tone } = reportState(first)
  return {
    kind: 'Browser report',
    title: reportTitle(first),
    line: [first.url && `on ${pageText(first.url)}`, others.length && `${others.length} more`]
      .filter(Boolean)
      .join(', '),
    state: text,
    tone
  }
}
