import { formatDate, isValidDate, toDate } from '@/shared/lib/formats'
import { formatDuration } from '@/shared/lib/formats/format-duration'
import { RouteName } from '@/shared/types'
import type { ListRow } from '@/shared/ui/row-list'
import type { CronMonitor, QueueJob, SentryErrorGroup, SentryFeedback, SentryTrace } from '../types'
import {
  CRON_STATUS,
  describeSchedule,
  formatRelative,
  groupMonitors,
  lastRun,
  monitorStatus,
  nextRun,
  summarizeMonitors,
  type CronTone
} from './crons'
import { errorText, errorTitle } from './error-title'
import { formatJobMs, jobName, jobStatus, QUEUE_STATUS } from './queues'
import { spansLabel, traceStatusTone } from './trace-label'

// The lists of Sentry as dense rows (look Desk): what each one says, as plain
// functions. The tables of the same data stay for a place with more width.

/** The clock for today, the date before it for another day. */
export const listTime = (ts: string, now = new Date()): string => {
  const at = toDate(ts)
  if (!isValidDate(at)) return ''
  return formatDate(at, at.toDateString() === now.toDateString() ? 'HH:mm:ss' : 'DD.MM HH:mm:ss')
}
const hint = (ts: string) => (isValidDate(toDate(ts)) ? formatDate(ts) : undefined)

/** What went wrong in a trace, in a few words; '' when nothing did. */
export const traceFailure = (trace: SentryTrace): string => {
  // Of its spans; error_count adds exceptions and error lines of the log.
  if (trace.failed_spans) return `${trace.failed_spans} failed`
  if (trace.error_count) return `${trace.error_count} ${trace.error_count === 1 ? 'error' : 'errors'}`
  return traceStatusTone(trace.status) === 'error' ? trace.status : ''
}

export const traceRows = (traces: SentryTrace[]): ListRow[] => {
  const max = Math.max(1, ...traces.map((t) => t.duration_ms ?? 0))
  return traces.map((trace) => {
    const failure = traceFailure(trace)
    return {
      id: trace.trace_id,
      to: { name: RouteName.SentryTraceDetail, params: { traceId: trace.trace_id } },
      type: 'trace',
      summary: {
        kind: 'Trace',
        title: trace.transaction_name || trace.trace_id.slice(0, 12),
        line: [(trace.services ?? []).join(', '), spansLabel(trace.span_count ?? 0)].filter(Boolean).join(', '),
        ...(failure && { state: failure, tone: 'err' as const })
      },
      time: formatDuration(trace.duration_ms ?? 0, { unit: 'ms', style: 'compact' }),
      timeHint: hint(trace.received_at),
      bar: { share: ((trace.duration_ms ?? 0) / max) * 100, ...(failure && { tone: 'err' as const }) }
    }
  })
}

const TAG_TONES: Record<CronTone, 'ok' | 'err' | 'warn' | 'info' | undefined> = {
  ok: 'ok',
  err: 'err',
  miss: 'warn',
  run: 'info',
  wait: undefined
}

/** Problems first, as in the table. */
export const cronRows = (monitors: CronMonitor[], now: number): ListRow[] => {
  const { attention, rest } = groupMonitors(monitors, now)
  return [...attention, ...rest].map((m) => {
    const status = CRON_STATUS[monitorStatus(m, now)]
    const { words, expr } = describeSchedule(m.schedule)
    const last = lastRun(m, now)
    return {
      id: m.project ? `${m.project}/${m.slug}` : m.slug,
      to: { name: RouteName.SentryCronJob, params: { slug: m.slug }, query: { project: m.project } },
      type: 'cron',
      summary: {
        kind: 'Cron job',
        title: m.slug,
        line: [words === 'Custom schedule' ? expr : words, last.bad ? last.note : nextRun(m, now).text]
          .filter(Boolean)
          .join(', ')
      },
      tag: { text: status.label, tone: TAG_TONES[status.tone], hint: status.hint }
    }
  })
}

/** Over the jobs: the table of all of them, and how many want a look. */
export const allCronsRow = (monitors: CronMonitor[], now: number): ListRow => {
  const { attention } = summarizeMonitors(monitors, now)
  return {
    id: 'all',
    to: { name: RouteName.SentryCrons, query: { view: 'all' } },
    type: 'cron',
    summary: {
      kind: 'Table',
      title: 'All crons',
      line: [
        `${monitors.length} ${monitors.length === 1 ? 'job' : 'jobs'}`,
        attention && `${attention} ${attention === 1 ? 'needs' : 'need'} a look`
      ]
        .filter(Boolean)
        .join(', ')
    }
  }
}

export const queueRows = (jobs: QueueJob[], now: number): ListRow[] =>
  jobs.map((job) => {
    const status = QUEUE_STATUS[jobStatus(job)]
    return {
      id: job.id,
      to: { name: RouteName.SentryQueueJob, params: { id: job.id } },
      type: 'queue',
      summary: {
        kind: 'Job',
        title: jobName(job.job).short,
        line: [
          job.queue || 'default',
          job.attempts > 1 && `${job.attempts} tries`,
          formatJobMs(job.duration_ms),
          formatRelative(job.finished_at, now)
        ]
          .filter(Boolean)
          .join(', ')
      },
      tag: { text: status.label, tone: TAG_TONES[status.tone], hint: status.hint }
    }
  })

/** A group sent without an id has nothing to open: it is left out by its caller. */
export const errorGroupRow = (group: SentryErrorGroup, isOpened: (id: string) => boolean): ListRow => {
  const title = errorTitle(group, group.exception_value || 'Unknown error')
  const isBad = group.level === 'error' || group.level === 'fatal'
  return {
    id: group.sample_event_id,
    to: { name: RouteName.SentryExceptionDetail, params: { id: group.sample_event_id } },
    type: 'sentry',
    summary: {
      kind: 'Error',
      title: group.exception_type ? (title.split(/\\+/).pop() ?? title) : title,
      line: group.exception_type
        ? errorText(group)
        : group.message
          ? 'a message, not an exception'
          : 'an error without a type',
      // An error is what the list is of: only another level is worth a word.
      ...(!isBad && group.level && { state: group.level, tone: 'warn' as const })
    },
    group: group.fingerprint,
    count: group.count,
    time: listTime(group.last_seen),
    timeHint: `First ${hint(group.first_seen)}, last ${hint(group.last_seen)}`,
    hot: !isOpened(group.sample_event_id)
  }
}

export const feedbackRow = (item: SentryFeedback): ListRow => ({
  id: item.id,
  to: { name: RouteName.SentryFeedback, query: { id: item.id } },
  type: 'feedback',
  summary: {
    kind: 'Feedback',
    title: item.message || 'No message',
    line: [
      item.name || item.email || 'Anonymous',
      item.event_id ? 'with the error' : item.url && `on ${item.url.replace(/^https?:\/\/[^/]+/, '') || '/'}`
    ]
      .filter(Boolean)
      .join(', ')
  },
  time: listTime(item.received_at),
  timeHint: hint(item.received_at)
})
