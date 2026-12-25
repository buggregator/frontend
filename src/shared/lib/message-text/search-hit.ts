// Where the search of the feed is met in the text of a message.

type Hit = { start: number; text: string }

// What a card surely shows before its text folds: a new line costs as many
// characters as it leaves empty.
const SEEN = 200
const NEW_LINE = 60
// A sentence longer than this is entered in its middle.
const LEAD = 120

/** The first place of the query. The server searches with spaces for line breaks, so any space fits any. */
export const findHit = (text: string, query: string): Hit | null => {
  const words = query.trim().split(/\s+/).filter(Boolean)
  if (!words.length) return null
  const found = new RegExp(words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s+'), 'i').exec(text)
  return found && { start: found.index, text: found[0] }
}

const costOf = (text: string) => text.length + NEW_LINE * (text.split('\n').length - 1)

/** The text from the sentence of a far hit; from its beginning when the hit is near or there is none. */
export const fromHit = (text: string, hit: Hit | null): string => {
  if (!hit) return text
  const before = text.slice(0, hit.start)
  if (costOf(before) <= SEEN) return text

  const sentence = [...before.matchAll(/\n|[.!?]\s+/g)].at(-1)
  let start = sentence ? sentence.index + sentence[0].length : 0
  if (hit.start - start > LEAD) start = before.indexOf(' ', hit.start - LEAD) + 1 || hit.start
  return `… ${text.slice(start).trimStart()}`
}
