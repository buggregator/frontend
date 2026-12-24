import type { Inspector, InspectorSegment, InspectorTransaction } from '../types'

// The measured parts of a transaction, read for drawing.

export type SegmentRow = {
  // «db» of «db.sqlite».
  kind: string
  type: string
  label: string
  start: number
  duration: number
  // On the time of the whole transaction, in percent.
  left: number
  width: number
  isLongest: boolean
  // A query with the values it ran with.
  sql: string
  connection: string
}

type DbContext = { connection?: string; query?: string; bindings?: unknown[] | Record<string, unknown> }

/** A number, also one sent as text; 0 for anything else. */
export const toNumber = (value: unknown) => (Number.isFinite(Number(value)) ? Number(value) : 0)
const percent = (part: number, whole: number) => (whole > 0 ? Math.min(100, (part / whole) * 100) : 0)

export const transactionOf = (payload: Inspector) => payload[0] as InspectorTransaction

const withValues = ({ query = '', bindings }: DbContext) =>
  query && bindings && Object.keys(bindings).length ? `${query}\n-- ${JSON.stringify(bindings)}` : query

export const readSegments = (payload: Inspector): SegmentRow[] => {
  const transaction = transactionOf(payload)
  const whole = toNumber(transaction?.duration)
  const segments = (payload as (InspectorTransaction | InspectorSegment)[]).filter(
    (item): item is InspectorSegment =>
      item.model === 'segment' && (item as InspectorSegment).transaction?.hash === transaction?.hash
  )
  const longest = Math.max(0, ...segments.map((s) => toNumber(s.duration)))

  return segments.map((segment) => {
    const type = segment.type || 'part'
    const db = (segment.context as { db?: DbContext } | undefined)?.db ?? {}
    const [start, duration] = [toNumber(segment.start), toNumber(segment.duration)]
    const left = percent(start, whole)
    return {
      kind: type.split('.')[0],
      type,
      label: db.query || segment.label || segment.name || type,
      start,
      duration,
      left,
      // One that ended after the transaction stops at its end.
      width: Math.min(percent(duration, whole), 100 - left),
      isLongest: duration > 0 && duration === longest,
      sql: withValues(db),
      connection: db.connection ?? ''
    }
  })
}

/** What no part has measured. Parts may lie one inside another. */
export const timeOutside = (rows: SegmentRow[], whole: number): number => {
  let covered = 0
  let end = 0
  for (const { start, duration } of [...rows].sort((a, b) => a.start - b.start)) {
    const last = Math.min(whole, start + duration)
    covered += Math.max(0, last - Math.max(start, end))
    end = Math.max(end, last)
  }
  return Math.max(0, whole - covered)
}

export const queriesOf = (rows: SegmentRow[]) => {
  const queries = rows.filter((row) => row.sql)
  return {
    count: queries.length,
    duration: queries.reduce((sum, row) => sum + row.duration, 0),
    first: queries[0]?.label ?? ''
  }
}

/** «0.07 ms», «80.8 ms», «111 ms», «1.23 s». */
export const msText = (ms: number): string => {
  if (ms >= 1000) return `${(ms / 1000).toFixed(2)} s`
  return `${Number(ms.toFixed(ms >= 100 ? 0 : ms >= 10 ? 1 : 2))} ms`
}
