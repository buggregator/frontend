// The sign-in code in the text of an SMS or a mail, and what stands around it.

export type TextSpan = { start: number; end: number }

export type MessageCode = {
  value: string
  // Where the reader meets it first.
  at: number
  // The site of the last line «@site #code», which ties the code to it.
  site: string
}

const LINK = /https?:\/\/[^\s<>"]+/gi
const LINK_TAIL = new Set('.,;:!?)]}»\'’”')
// Alone, not a piece of an order number (NW-20418) or the year of a date
// (31.12.2026); «G-482913» and «FB-12345» are how Google and Facebook send a code.
const DIGITS = /(?<!\w|\d[./])(?<!(?<!\b(?:G|FB))-)\d{4,8}(?![\w-])/g
const CODE_WORD = /(?<!\p{L})(?:(?:pass)?codes?|pins?|otp|passwords?|код(?:а|у|ом|е|ы)?|парол(?:ь|я|ю|ем|е|и))(?!\p{L})/giu
const SITE_LINE = /(?:^|\n)@([a-z0-9.-]+) #(\w+)(?: @[a-z0-9.-]+)?\s*$/i

// A mail has more digits than its code: the year of its last line, a postcode.
const YEAR = /^(?:19|20)\d\d$/
const NEAR_IN_MAIL = 80

export const spansOf = (text: string, pattern: RegExp): TextSpan[] =>
  [...text.matchAll(pattern)].map((m) => ({ start: m.index, end: m.index + m[0].length }))

// A loop, not a pattern with `$`: that one is slow on a long run of brackets.
const withoutTail = (text: string, end: number) => {
  let last = end
  while (LINK_TAIL.has(text[last - 1])) last--
  return last
}

export const linkSpans = (text: string): TextSpan[] =>
  spansOf(text, LINK).map(({ start, end }) => ({ start, end: withoutTail(text, end) }))

/** Whole numbers only: 1234 is not in 0041234567890. */
export const numberSpans = (text: string, value?: string): TextSpan[] =>
  spansOf(text, DIGITS).filter((n) => value === undefined || text.slice(n.start, n.end) === value)

const distance = (a: TextSpan, b: TextSpan) => Math.max(a.start - b.end, b.start - a.end, 0)

/** The number closest to a word. Both lists are in the order of the text. */
const nearestTo = (words: TextSpan[], numbers: TextSpan[], within: number): TextSpan | undefined => {
  let best: TextSpan | undefined
  let bestDistance = within
  let w = 0
  for (const n of numbers) {
    while (w + 1 < words.length && distance(n, words[w + 1]) <= distance(n, words[w])) w++
    const d = distance(n, words[w])
    if (d < bestDistance) [best, bestDistance] = [n, d]
  }
  return best
}

const withoutLinks = (text: string) =>
  linkSpans(text).reduceRight((t, { start, end }) => t.slice(0, start) + ' '.repeat(end - start) + t.slice(end), text)

/**
 * An order number is digits too: a code needs its word in the text, and of
 * several numbers the one nearest to the word is taken.
 */
export const findCode = (text: string, { isMail = false } = {}): MessageCode | null => {
  const words = spansOf(text, CODE_WORD)
  if (!words.length) return null

  const valueOf = (n: TextSpan) => text.slice(n.start, n.end)
  const numbers = numberSpans(withoutLinks(text)).filter((n) => !isMail || !YEAR.test(valueOf(n)))
  const [, site = '', siteCode = ''] = SITE_LINE.exec(text) ?? []
  const found =
    numbers.find((n) => valueOf(n) === siteCode) ?? nearestTo(words, numbers, isMail ? NEAR_IN_MAIL : Infinity)
  if (!found) return null

  const value = valueOf(found)
  return { value, at: numbers.find((n) => valueOf(n) === value)!.start, site: value === siteCode ? site : '' }
}
