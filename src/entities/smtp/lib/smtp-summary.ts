import type { EventSummary } from '@/shared/types'
import type { SMTP } from '../types'
import { formatInviteWhen } from './smtp-parts'
import { smtpRejectInfo } from './smtp-reject'

export const smtpSummary = (payload: SMTP): EventSummary => {
  const to = payload.to ?? []
  const first = to[0]?.email || payload.rejected_recipients?.[0]?.email || ''
  const reject = smtpRejectInfo(payload)
  const more = to.length > 1 ? ` and ${to.length - 1} more` : ''
  return {
    kind: 'Mail',
    title: payload.subject || (payload.attempt ? 'Attempt, no mail body' : 'No subject'),
    line: [
      // The feed has no Cc and Bcc: without To nothing is known.
      first && `to ${first}${more}`,
      payload.calendar && ['an invitation', formatInviteWhen(payload.calendar)].filter(Boolean).join(' for '),
      reject?.ruleName && `by the rule ${reject.ruleName}`
    ]
      .filter(Boolean)
      .join(', '),
    state: reject?.label,
    tone: reject ? (reject.kind === 'partial' ? 'warn' : 'err') : undefined
  }
}
