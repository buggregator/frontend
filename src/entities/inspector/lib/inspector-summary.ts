import { plainCountOf } from '@/shared/lib/formats/count-text'
import type { EventSummary } from '@/shared/types'
import type { Inspector } from '../types'
import { errorsOf, resultOf } from './inspector-details'
import { msText, queriesOf, readSegments, toNumber, transactionOf } from './inspector-segments'

export const inspectorSummary = (payload: Inspector): EventSummary => {
  const { name, duration } = transactionOf(payload)
  const { count } = queriesOf(readSegments(payload))
  const error = errorsOf(payload)[0]?.message
  const { text, tone } = resultOf(payload)
  const isFailed = !!error || tone === 'err'
  return {
    kind: 'Inspector',
    title: name || 'Transaction',
    line: [duration && msText(toNumber(duration)), count && plainCountOf(count, 'query', 'queries'), error]
      .filter(Boolean)
      .join(', '),
    ...(isFailed ? { state: tone === 'err' ? text : 'error', tone: 'err' as const } : {})
  }
}
