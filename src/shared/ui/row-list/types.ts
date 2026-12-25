import type { RouteLocationRaw } from 'vue-router'
import type { EventSummary } from '../../types'
import type { TagTone } from '../event-tag'

/** One thing in a dense list that is no feed event: a trace, a job, a chat. */
export type ListRow = {
  // As its page's address names it: the open one is marked by it.
  id: string
  to: RouteLocationRaw
  // Its tile: an event type, or trace, cron, queue, chat, feedback.
  type: string
  summary: EventSummary
  time?: string
  timeHint?: string
  // The state at the end of the row, in place of the time.
  tag?: { text: string; tone?: TagTone; hint?: string }
  // How long it took beside the others, in percent.
  bar?: { share: number; tone?: 'err' }
  hot?: boolean
  count?: number
  // What the row is of, when it stands for several and leads to one of them.
  group?: string
}
