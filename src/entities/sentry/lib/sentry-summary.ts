import { filePlace } from '@/shared/lib/formats/file-place'
import { previewText } from '@/shared/lib/formats/preview-text'
import type { EventSummary } from '@/shared/types'
import type { Sentry } from '../types'
import { frameFile, frameSnippet, topFrame } from './frames'
import { isSentryMessage, resolveExceptionValues, sentryMessageText } from './resolve-exceptions'

// Below an error: a message somebody sent on purpose.
const CALM: Record<string, EventSummary['tone']> = {
  warning: 'warn',
  info: undefined,
  debug: undefined,
  log: undefined
}

export const sentrySummary = (payload: Sentry): EventSummary => {
  const level = payload?.level ?? 'error'
  const tone = level in CALM ? CALM[level] : 'err'
  const place = [payload?.environment, payload?.server_name].filter(Boolean).join(', ')
  if (isSentryMessage(payload)) {
    return {
      kind: 'Message',
      title: previewText(sentryMessageText(payload), 200),
      line: place || 'A message, not an exception',
      // A quiet level says nothing new.
      state: tone && level,
      tone
    }
  }
  const [exception] = resolveExceptionValues(payload)
  const frame = topFrame(exception)
  const text = previewText(exception?.value, 200)
  const snippet = frameSnippet(frame, 0, 0)
  return {
    kind: 'Error',
    // captureMessage of a browser with a stack: an exception without a type.
    title: exception?.type || text || 'Unknown error',
    line: (exception?.type && text) || filePlace(frame && frameFile(frame), frame?.lineno) || place,
    tone,
    code: snippet?.lines[0]?.text.trim() || undefined
  }
}
