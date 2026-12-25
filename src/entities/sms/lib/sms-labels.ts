import type { NormalizedEvent } from '@/shared/types'
import type { SmsPayload } from '../types'
import { missingFieldName, smsFacts } from './sms-facts'

type Label = NormalizedEvent<SmsPayload>['labels'][number]

/** What the feed says beside the type: how it was sent, what is wrong. The code and the parts stand by the text. */
export const smsLabels = (payload: SmsPayload): Label[] => {
  const { unfilled } = smsFacts(payload)
  const missing = payload.warnings ?? []
  const labels: (Label | false)[] = [
    !!payload.gateway && payload.gateway,
    missing.length > 0 && { text: `Missing: ${missing.map(missingFieldName).join(', ')}`, color: 'red' },
    unfilled.length > 0 && { text: `Not filled: ${unfilled.join(', ')}`, color: 'red' }
  ]
  return labels.filter((label) => label !== false)
}
