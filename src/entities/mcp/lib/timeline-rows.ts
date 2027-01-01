import type { McpTimelineRow } from '../types'

export type TimelineLine = McpTimelineRow & { depth: number }
export type TimelineScale = { from: number; length: number }

/** The rows with how deep each one hangs; `callId`: only that call and what was inside. */
export const timelineLines = (rows: McpTimelineRow[], callId = ''): TimelineLine[] => {
  const byId = new Map(rows.map((row) => [row.id, row]))
  // Up to the call. A ring of parents ends too.
  const wayUp = (row: McpTimelineRow) => {
    const way: McpTimelineRow[] = []
    for (let at = row.parent; at && way.length < rows.length; ) {
      const parent = byId.get(at)
      if (!parent) break
      way.push(parent)
      at = parent.parent
    }
    return way
  }
  return rows.flatMap((row) => {
    const way = wayUp(row)
    if (callId && (way.at(-1) ?? row).call_id !== callId) return []
    return [{ ...row, depth: way.length }]
  })
}

/** From the first thing to the end of the last; `total`: what an open call reaches to. */
export const timelineScale = (lines: TimelineLine[], total: number, isWhole: boolean): TimelineScale => {
  if (isWhole || !lines.length) return { from: 0, length: Math.max(1, total) }
  const from = Math.min(...lines.map((l) => l.start_ms))
  const to = Math.max(...lines.map((l) => (l.duration_ms === null ? total : l.start_ms + l.duration_ms)))
  return { from, length: Math.max(1, to - from) }
}

const percent = (ms: number, { from, length }: TimelineScale) =>
  Math.max(0, Math.min(100, ((ms - from) / length) * 100))

/** Where the bar of a row stands, in percent. */
export const barOf = (line: TimelineLine, scale: TimelineScale) => {
  const left = percent(line.start_ms, scale)
  const end = line.duration_ms === null ? 100 : percent(line.start_ms + line.duration_ms, scale)
  return { left, width: end - left, isMoment: line.duration_ms === 0 }
}

/** The failure inside a call that says most: an exception, else a failed request. */
export const causeOf = (rows: McpTimelineRow[], callId: string) => {
  const inside = timelineLines(rows, callId).filter((row) => row.kind !== 'call' && row.is_error)
  return inside.find((row) => row.kind === 'error') ?? inside[0] ?? null
}

/** The call to speak of first: the first failed one with a known cause. */
export const tellingCall = (rows: McpTimelineRow[]) =>
  rows.find((row) => row.kind === 'call' && row.is_error && row.call_id && causeOf(rows, row.call_id))?.call_id ?? ''
