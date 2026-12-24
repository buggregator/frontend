import { normalizeEvent } from '@/shared/lib/normalize-event'
import type { LabelColor, NormalizedEvent, ServerEvent } from '@/shared/types'
import { EventTypes } from '@/shared/types'
import type { Sentry } from '../types'
import { frameFile, topFrame } from './frames'
import { resolveExceptionValues, sentryList, sentryMessageText } from './resolve-exceptions'

// Only the origin values the SDK sent: an unset one is left out, not shown as «null» or «-».
const pickSet = (values: Record<string, unknown>): Record<string, string> =>
  Object.fromEntries(
    Object.entries(values)
      .filter(([, v]) => v !== null && v !== undefined && v !== '')
      .map(([k, v]) => [k, String(v)])
  )

const LEVEL_COLORS: Record<string, LabelColor> = {
  fatal: 'red',
  error: 'red',
  warning: 'amber',
  info: 'blue'
}

// captureMessage (even with an attached stacktrace) is a message, not an exception.
const isMessage = (payload?: Sentry) =>
  !sentryList(payload?.exception).length && !!sentryMessageText(payload)

export const normalizeSentryEvent = (event: ServerEvent<Sentry>): NormalizedEvent<Sentry> => {
  const { payload } = event
  const level = payload?.level || 'error'
  // The list gets a preview without the release: the server names it in the facets.
  const release = payload?.release || event.facets?.release?.[0]
  const frame = topFrame(resolveExceptionValues(payload)[0])

  return normalizeEvent(event, {
    type: EventTypes.Sentry,
    labels: [
      { text: level, color: LEVEL_COLORS[level] ?? 'gray' },
      ...(isMessage(payload) ? ['message'] : []),
      ...(payload?.platform ? [payload.platform] : []),
      ...(release ? [release] : [])
    ],
    origin: pickSet({
      logger: payload?.logger,
      environment: payload?.environment,
      file: frame && frameFile(frame),
      line_number: frame?.lineno
    }),
    serverName: payload?.server_name || ''
  })
}
