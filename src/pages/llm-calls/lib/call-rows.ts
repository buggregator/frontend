import type { GenAICall, GenAICallsPage } from '@/entities/genai'

// The rows on screen are the server's list from its newest call down, without
// a hole. These put a newer answer over them and keep it so.

const idsOf = (rows: GenAICall[]) => new Set(rows.map((c) => c.id))

// The server's order: newest first, then by id. Parsed, not compared as text:
// the fraction of a second has no fixed length.
export const isBelow = (a: GenAICall, b: GenAICall) => {
  const diff = Date.parse(a.started_at) - Date.parse(b.started_at)
  return diff < 0 || (diff === 0 && a.id > b.id)
}

export const overlaps = (shown: GenAICall[], rows: GenAICall[]) => {
  const known = idsOf(shown)
  return rows.some((c) => known.has(c.id))
}

// The calls stored since: not the older ones that are not loaded yet.
export const arrivedIds = (shown: GenAICall[], shownTotal: number, rows: GenAICall[]) => {
  const known = idsOf(shown)
  const last = shown.length < shownTotal ? shown.at(-1) : undefined
  return rows.filter((c) => !known.has(c.id) && !(last && isBelow(c, last))).map((c) => c.id)
}

// The newest page, then the older rows on screen. Without a common row there
// may be calls between them, so the older ones go. The total says how many
// of them still exist: calls leave the period from the end.
export const withNewest = (shown: GenAICall[], { rows, total }: GenAICallsPage) => {
  const last = rows.at(-1)
  if (!last || !overlaps(shown, rows)) return rows
  const older = shown.filter((c) => isBelow(c, last))
  return [...rows, ...older.slice(0, Math.max(0, total - rows.length))]
}
