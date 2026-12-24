import type { NormalizedEvent } from '@/shared/types'
import type { SmsPayload } from '../types'
import { plural } from './sms-fact-rows'
import { missingFieldName, savesParts, smsFacts } from './sms-facts'

type Label = NormalizedEvent<SmsPayload>['labels'][number]

/** What the feed says beside the type: how it was sent, what it costs, what is wrong. */
export const smsLabels = (payload: SmsPayload): Label[] => {
  const facts = smsFacts(payload)
  const { count, code, links, unfilled } = facts
  const missing = payload.warnings ?? []
  const parts = `${plural(count.parts, 'part')}${count.unicode ? ', Unicode' : ''}`
  const labels: (Label | false)[] = [
    !!payload.gateway && payload.gateway,
    missing.length > 0 && { text: `Missing: ${missing.map(missingFieldName).join(', ')}`, color: 'red' },
    unfilled.length > 0 && { text: `Not filled: ${unfilled.join(', ')}`, color: 'red' },
    !!code && { text: code.value, color: 'blue' },
    count.parts > 0 && (savesParts(facts) ? { text: parts, color: 'orange' } : parts),
    links.length > 0 && plural(links.length, 'link')
  ]
  return labels.filter((label) => label !== false)
}
