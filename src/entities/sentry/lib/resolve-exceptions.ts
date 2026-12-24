import { sentryList } from '@/shared/lib/helpers'
import type { Sentry, SentryException, SentryFrame } from '../types'

type Stacktrace = { frames?: SentryFrame[] }

const hasFrames = (st?: Stacktrace): boolean => Boolean(st?.frames && st.frames.length > 0)

// Lives in shared: the desktop notice reads it too. Re-exported for this slice.
export { sentryList } from '@/shared/lib/helpers'

// The text of a message event: `message` is a string in the store API and
// {formatted, message, params} in envelopes; older SDKs send `logentry`.
export const sentryMessageText = (payload?: Sentry): string => {
  const message = payload?.message as unknown
  if (typeof message === 'string') return message
  if (message && typeof message === 'object') {
    const obj = message as { formatted?: string; message?: string }
    return obj.formatted || obj.message || ''
  }
  return payload?.logentry?.message || ''
}

// captureMessage (even with an attached stacktrace) is a message, not an exception.
export const isSentryMessage = (payload?: Sentry): boolean =>
  !sentryList(payload?.exception).length && !!sentryMessageText(payload)

const topLevelStacktrace = (payload?: Sentry): Stacktrace | undefined => {
  const top = (payload as { stacktrace?: Stacktrace } | undefined)?.stacktrace
  if (hasFrames(top)) return top

  const threads = sentryList<{ stacktrace?: Stacktrace }>((payload as { threads?: unknown } | undefined)?.threads)
  for (const thread of threads) {
    if (hasFrames(thread.stacktrace)) return thread.stacktrace
  }
  return undefined
}

// resolveExceptionValues returns the event's exception chain, the thrown
// exception first and its causes after it, or — for a message event whose
// stacktrace is attached at the top level or under threads (PHP captureMessage
// with attach_stacktrace, some JS SDKs) — a single synthesized exception so
// the trace renders like any other.
// The Sentry protocol lists the chain oldest first: the thrown exception is
// the LAST value, and sentry.io titles the event by it (#9406).
export const resolveExceptionValues = (payload?: Sentry): SentryException[] => {
  const values = sentryList<SentryException>(payload?.exception)
  if (values.length > 0) return [...values].reverse()

  const stacktrace = topLevelStacktrace(payload)
  if (stacktrace) {
    return [{ type: 'Message', value: sentryMessageText(payload), stacktrace } as SentryException]
  }
  return []
}
