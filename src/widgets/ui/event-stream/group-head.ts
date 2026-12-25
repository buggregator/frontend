import { splitRequest, traceStatusTone } from '@/entities/sentry'
import type { SentryTrace } from '@/entities/sentry/types'
import { formatDuration } from '@/shared/lib/formats/format-duration'
import { EventTypes } from '@/shared/types'
import { eventSummary } from '../event-summary'
import type { StreamGroup } from './types'

/** Without the root of its trace, a request is over after this silence. */
export const SILENCE_SECONDS = 30

export type GroupHead = {
  // «POST», «JOB», «CLI»; empty when nothing says it.
  verb: string
  name: string
  // The whole name, when `name` is its end.
  fullName: string
  state?: { text: string; tone: 'ok' | 'err' }
  isRunning: boolean
  // «5.1 s», «4.2 s+»: it took at least that long.
  duration: string
}

const ms = (value: number) => formatDuration(value, { unit: 'ms', style: 'compact' })

const verbOf = (op: string) => {
  if (/^(queue|job|messaging)/.test(op)) return 'JOB'
  if (/^(console|cli|command)/.test(op)) return 'CLI'
  return /^cron/.test(op) ? 'CRON' : ''
}

const named = (name: string, op = ''): Pick<GroupHead, 'verb' | 'name' | 'fullName'> => {
  const { method, route } = splitRequest(name)
  // «App\Jobs\RefundPayment»: the class says enough, a path is kept whole.
  return { verb: method || verbOf(op), name: route.includes('/') ? route : route.split('\\').pop() || route, fullName: name }
}

const stateOf = ({ root_status: root, status }: SentryTrace): GroupHead['state'] => {
  // `status` is an error also when only a log line is one.
  const said = root || status
  const tone = traceStatusTone(said)
  if (tone === 'neutral') return undefined
  const text = said === 'error' ? 'failed' : said.replace(/_/g, ' ')
  return { text, tone: tone === 'ok' ? 'ok' : 'err' }
}

// Only a profile or a transaction of Inspector is about the request itself.
const nameFromEvents = ({ events }: StreamGroup) => {
  const teller = events.find(({ type }) => type === EventTypes.Inspector || type === EventTypes.Profiler)
  return teller ? named(eventSummary(teller).title) : { verb: '', name: 'Request', fullName: 'Request' }
}

/** What stands over the rows: from the stored trace, without it from the events. */
export const groupHead = (group: StreamGroup, trace: SentryTrace | undefined, now: number): GroupHead => {
  // Parts of it are stored, the root is not: it may still be going on.
  const isOpen = trace?.has_root === false
  if (trace && !(isOpen && isWaiting(group, now))) {
    return {
      ...named(trace.transaction_name || 'Request', trace.op),
      state: stateOf(trace),
      isRunning: false,
      // A part may be shorter than what is known of the whole.
      duration: isOpen ? `${ms(Math.max(trace.duration_ms ?? 0, (group.lastAt - group.startedAt) * 1000))}+` : ms(trace.duration_ms ?? 0)
    }
  }
  const isRunning = isWaiting(group, now)
  const lasted = ((isRunning ? now : group.lastAt) - group.startedAt) * 1000
  const time = lasted >= 1 ? ms(lasted) : ''
  const name = trace?.transaction_name ? named(trace.transaction_name, trace.op) : nameFromEvents(group)
  return { ...name, isRunning, duration: time && !isRunning ? `${time}+` : time }
}

/** Its last event is so fresh that more may come. */
export const isWaiting = (group: Pick<StreamGroup, 'lastAt'>, now: number) => now - group.lastAt < SILENCE_SECONDS

/**
 * Whether a group has a head. One event of a trace nobody stored is a row like
 * any other: SDKs put a trace id on every error, with tracing or without.
 */
export const hasHead = (group: StreamGroup, trace: SentryTrace | undefined) =>
  !!group.traceId && (!!trace || group.events.length > 1)
