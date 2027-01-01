import { daysBetween, formatDate, useFormats } from '@/shared/lib/formats'
import type { IconName } from '@/shared/ui'
import type { McpCall, McpClient, McpRunInfo } from '../types'

const { formatDuration } = useFormats()

export type CallTone = 'ok' | 'err' | 'warn' | 'info'
type StateWord = { tone: CallTone; icon: IconName; text: string }

const STATES: Record<McpCall['state'], StateWord> = {
  running: { tone: 'info', icon: 'running', text: 'Running' },
  waiting: { tone: 'warn', icon: 'help', text: 'Waits for a person' },
  listening: { tone: 'info', icon: 'broadcast', text: 'Listening' },
  ok: { tone: 'ok', icon: 'check', text: 'OK' },
  tool_error: { tone: 'err', icon: 'error', text: 'Tool error' },
  protocol_error: { tone: 'err', icon: 'blocked', text: 'Protocol error' },
  cancelled: { tone: 'warn', icon: 'stop', text: 'Cancelled' },
  lost: { tone: 'err', icon: 'plug-off', text: 'Connection lost' }
}

type Stateful = Pick<McpCall, 'state' | 'error' | 'progress'>

/** The state of a call, with its code or how far it is. */
export const callState = ({ state, error, progress }: Stateful): StateWord => {
  const word = STATES[state] ?? { tone: 'info', icon: 'info', text: state }
  if (state === 'protocol_error' && error?.code) return { ...word, text: `${word.text} ${error.code}` }
  if (state === 'running' && progress) return { ...word, text: `${word.text}, ${progressText(progress)}` }
  return word
}

export const progressText = ({ done, total }: { done: number; total: number | null }) =>
  total ? `${done} of ${total}` : String(done)

export const isOpen = ({ state }: Pick<McpCall, 'state'>) =>
  state === 'running' || state === 'waiting' || state === 'listening'

export const durationText = (ms: number | null) =>
  ms === null ? '' : formatDuration(ms, { unit: 'ms', style: 'compact' })

/** The time of today, else with the day. */
export const startedText = (time: string) => {
  const at = new Date(time)
  return formatDate(at, daysBetween(at, new Date()) === 0 ? 'HH:mm:ss' : 'D MMM HH:mm:ss')
}

export const countOf = (n: number, one: string) => `${n.toLocaleString('en-US')} ${one}${n === 1 ? '' : 's'}`

/** «status: PAID, limit: 2» of the first characters of the arguments. */
export const argsLine = (start: string | null) => {
  if (!start) return ''
  try {
    const value = JSON.parse(start)
    if (value === null || typeof value !== 'object') return start
    return Object.entries(value)
      .map(([k, v]) => `${k}: ${typeof v === 'string' ? v : JSON.stringify(v)}`)
      .join(', ')
  } catch {
    // Cut in the middle: as it is.
    return start
  }
}

export const clientName = (client: McpClient | null) => client?.title || client?.name || 'Unknown agent'

/** Whose calls a run holds: an agent's, or those a person made from these pages. */
export const whoRan = (run: Pick<McpRunInfo, 'by' | 'client'>) =>
  run.by === 'person' ? 'Called by hand' : clientName(run.client)

/** A call a person made from these pages. */
export const isByHand = ({ source }: Pick<McpCall, 'source'>) => source === 'form' || source === 'repeat'

export const isGroupedByTime = (run: Pick<McpRunInfo, 'by'>) => run.by === 'time'
