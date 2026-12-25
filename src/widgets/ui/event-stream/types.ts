import type { EventSummary, ServerEvent } from '@/shared/types'

/** One row of a group: an event, or several that say the same. */
export type StreamLine = {
  // Of its first event: stays while equal ones join it.
  id: string
  type: string
  summary: EventSummary
  // The oldest first.
  events: ServerEvent<unknown>[]
  // Which of them a click opens.
  target: ServerEvent<unknown>
  // How many equal ones; 1 for a row that says its number itself («6 logs»).
  count: number
  // Its title is a number of things, not an event.
  isTally?: boolean
}

/** What one request, job or command did; or one event that names no trace. */
export type StreamGroup = {
  key: string
  traceId?: string
  project: string | null
  lines: StreamLine[]
  events: ServerEvent<unknown>[]
  // Seconds, as the server stamps events.
  startedAt: number
  lastAt: number
}
