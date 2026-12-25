import type { SentryTraceDetail } from '@/entities/sentry/types'
import type { RelatedAnswer, RequestStart } from '@/shared/lib/request-context'

// A trace and an event have pages of their own, one request may be opened by
// either. What the page before knew of it is kept, so that the sections do not
// go and come back between the two.
type Known = { answer: RelatedAnswer | null; detail: SentryTraceDetail | null }
let last: Known = { answer: null, detail: null }

export const keepRequest = (known: Known) => {
  last = known
}

/** What is known of the request that `start` belongs to. */
export const knownRequest = (start: RequestStart): Known => {
  const isSame =
    'uuid' in start
      ? last.answer?.items.some((item) => item.id === start.uuid && item.type)
      : last.answer?.trace_ids.includes(start.traceId)
  return isSame ? last : { answer: null, detail: null }
}
