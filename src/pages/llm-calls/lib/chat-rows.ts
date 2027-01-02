import { type GenAIChat, type GenAIPage } from '@/entities/genai'
import { countOf } from '@/shared/lib/formats/count-text'

// The rows on screen are the server's list from its top down, without a hole.
// These put a newer answer over them and keep it so. A chat that got a call
// moves to the top; the others keep their order.
type Page = GenAIPage<GenAIChat>

const byId = (rows: GenAIChat[]) => new Map(rows.map((c) => [c.id, c]))

export const overlaps = (shown: GenAIChat[], rows: GenAIChat[]) => {
  const known = byId(shown)
  return rows.some((c) => known.has(c.id))
}

// By chat id, what is new since: «new», «+2 calls». Not the older chats that
// are not loaded yet: they stand below every row on screen.
export const marksOf = (shown: GenAIChat[], shownTotal: number, rows: GenAIChat[]) => {
  const known = byId(shown)
  const lastKnown = rows.map((c) => known.has(c.id)).lastIndexOf(true)
  const isWhole = shown.length >= shownTotal || lastKnown < 0
  const marks: Record<string, string> = {}
  rows.forEach((chat, i) => {
    const before = known.get(chat.id)
    if (!before) {
      if (isWhole || i < lastKnown) marks[chat.id] = 'new'
    } else if (chat.calls > before.calls) {
      marks[chat.id] = `+${countOf(chat.calls - before.calls, 'call')}`
    }
  })
  return marks
}

// The top of the list, then the older rows on screen. Without a common row
// there may be chats between them, so the older ones go. The total says how
// many of them still exist: chats leave the period from the end. One that is
// missing above a row that did not move is gone: it became a part of another.
export const withNewest = (shown: GenAIChat[], { rows, total }: Page) => {
  if (!overlaps(shown, rows)) return rows
  const known = byId(rows)
  const stayed = shown.map((c) => known.get(c.id)?.calls === c.calls).lastIndexOf(true)
  const older = shown.slice(stayed + 1).filter((c) => !known.has(c.id))
  return [...rows, ...older.slice(0, Math.max(0, total - rows.length))]
}
