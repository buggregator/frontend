import { countOf } from '@/shared/lib/formats/count-text'
import type { EventSummary } from '@/shared/types'
import type { XdebugTrace } from '../types'
import { formatSeconds, traceTitle } from './trace-format'

export const xdebugTraceSummary = (payload: XdebugTrace): EventSummary => ({
  kind: 'Function trace',
  title: traceTitle(payload),
  line: `${countOf(payload.calls, 'call')}, ${formatSeconds(payload.duration)}`,
  ...(payload.truncated ? { state: 'cut', tone: 'warn' as const } : {})
})
