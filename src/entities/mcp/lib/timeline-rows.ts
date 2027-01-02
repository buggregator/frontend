import { countOf } from '@/shared/lib/formats/count-text'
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

export type AskedCall = { id: string; title: string; isGuess: boolean }

/** The answers of the model by their number in the run, and the calls each one asked for. */
export const modelAnswers = (rows: McpTimelineRow[]) => {
  const answers = rows.filter((row) => row.kind === 'model' && !row.is_error)
  const numbers = new Map(answers.map((row, i) => [row.id, i + 1]))
  const calls = new Map<string, AskedCall[]>()
  rows.forEach(({ id, title, asked_by: by }) => {
    if (by) calls.set(by.row, [...(calls.get(by.row) ?? []), { id, title, isGuess: by.tie === 'guess' }])
  })
  return { numbers, calls }
}
export type ModelAnswers = ReturnType<typeof modelAnswers>

/** «answer 2, asked for pay_order» of a request to the model; a guess says that it is one. */
export const answerLine = ({ id, is_error: isError }: Pick<McpTimelineRow, 'id' | 'is_error'>, { numbers, calls }: ModelAnswers) => {
  if (isError) return 'request to the model, no answer'
  const asked = calls.get(id) ?? []
  const what = asked.length === 1 ? asked[0].title : countOf(asked.length, 'call')
  const guesses = asked.filter(({ isGuess }) => isGuess).length
  const isAllGuess = guesses === asked.length
  const how = isAllGuess ? 'looks like it asked for' : 'asked for'
  const some = guesses && !isAllGuess ? `, ${guesses} by a guess` : ''
  return `answer ${numbers.get(id)}${asked.length ? `, ${how} ${what}${some}` : ''}`
}

/** «asked for in answer 2» of a call; '' where nobody knows. */
export const askedLine = ({ asked_by: by }: Pick<McpTimelineRow, 'asked_by'>, { numbers }: ModelAnswers) => {
  const number = by && numbers.get(by.row)
  return number ? `${by.tie === 'guess' ? 'looks asked for' : 'asked for'} in answer ${number}` : ''
}
