import type { EventSummary } from '@/shared/types'
import type { BroadcastPayload } from '../types'
import { broadcastProblems } from './payload'

export const broadcastSummary = (payload: BroadcastPayload): EventSummary => {
  const [first, ...others] = payload.channels ?? []
  const problems = broadcastProblems(payload)
  const problem = problems.find((p) => p.tone === 'error') ?? problems.find((p) => p.tone === 'warning')
  return {
    kind: 'Broadcast',
    title: payload.name.split('\\').pop() || payload.name,
    line: [
      first ? `on ${first}${others.length ? ` and ${others.length} more` : ''}` : 'on no channel',
      problem?.text
    ]
      .filter(Boolean)
      .join(', '),
    ...(problem ? { state: 'check it', tone: problem.tone === 'error' ? ('err' as const) : ('warn' as const) } : {})
  }
}
