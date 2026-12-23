import type { SmsPayload } from '../types'
import { countParts, plainVersion, type PlainText, type SmsParts } from './sms-parts'

// What the text of an SMS tells for sure. Nothing here is a guess about the
// phone or the operator.

export type SenderKind = 'none' | 'name' | 'number'

export type SmsCode = {
  value: string
  // Where the reader meets it first.
  at: number
  // The site of the last line «@site #code», which ties the code to it.
  site: string
}

export type SmsFacts = {
  count: SmsParts
  plain: PlainText | null
  code: SmsCode | null
  links: string[]
  // Variables the app left in the text: {{ name }}, ${name}.
  unfilled: string[]
  sender: SenderKind
}

export const SENDER_NAME_MAX = 11

// Bounded, so that a long text of open braces stays quick to read.
export const UNFILLED = /\{\{[^{}\n]{1,80}\}\}|\$\{[^{}\n]{1,80}\}/g
const LINK = /https?:\/\/[^\s<>"]+/gi
const LINK_TAIL = /[.,;:!?)\]}»'’”]+$/
// The same digits as GET /api/sms/message/{uuid}/codes.
const DIGITS = /\b\d{4,8}\b/g
const CODE_WORD = /(?<!\p{L})(?:(?:pass)?codes?|pins?|otp|passwords?|код(?:а|у|ом|е|ы)?|парол(?:ь|я|ю|ем|е|и))(?!\p{L})/giu
const SITE_LINE = /(?:^|\n)@([a-z0-9.-]+) #(\w+)(?: @[a-z0-9.-]+)?\s*$/i

export type TextSpan = { start: number; end: number }

const spansOf = (text: string, pattern: RegExp): TextSpan[] =>
  [...text.matchAll(pattern)].map((m) => ({ start: m.index, end: m.index + m[0].length }))

export const linkSpans = (text: string): TextSpan[] =>
  spansOf(text, LINK).map(({ start, end }) => ({
    start,
    end: start + text.slice(start, end).replace(LINK_TAIL, '').length
  }))

export const unfilledSpans = (text: string): TextSpan[] => spansOf(text, UNFILLED)

const distance = (a: TextSpan, b: TextSpan) => Math.max(a.start - b.end, b.start - a.end, 0)

// An order number is digits too: a code needs its word in the text, and of
// several numbers the one nearest to the word is taken.
const findCode = (text: string): SmsCode | null => {
  const words = spansOf(text, CODE_WORD)
  if (!words.length) return null

  const links = linkSpans(text)
  const numbers = spansOf(text, DIGITS).filter((n) => !links.some((l) => n.start < l.end && l.start < n.end))
  if (!numbers.length) return null

  const [, site = '', siteCode = ''] = SITE_LINE.exec(text) ?? []
  const valueOf = (n: TextSpan) => text.slice(n.start, n.end)
  const near = (n: TextSpan) => Math.min(...words.map((w) => distance(n, w)))
  const found =
    numbers.find((n) => valueOf(n) === siteCode) ??
    numbers.reduce((best, n) => (near(n) < near(best) ? n : best))
  const value = valueOf(found)

  return { value, at: numbers.find((n) => valueOf(n) === value)!.start, site: value === siteCode ? site : '' }
}

const senderKind = (from: string): SenderKind => {
  if (!from.trim()) return 'none'
  return /\p{L}/u.test(from) ? 'name' : 'number'
}

export const smsFacts = ({ from, message }: Pick<SmsPayload, 'from' | 'message'>): SmsFacts => {
  const text = message ?? ''
  const count = countParts(text)
  const textOf = ({ start, end }: TextSpan) => text.slice(start, end)

  return {
    count,
    plain: plainVersion(text, count),
    code: findCode(text),
    links: linkSpans(text).map(textOf),
    unfilled: [...new Set(unfilledSpans(text).map(textOf))],
    sender: senderKind(from ?? '')
  }
}

/** Plain characters would make the SMS cheaper. */
export const savesParts = ({ plain, count }: SmsFacts) => !!plain && plain.parts < count.parts

/** «From|MessagingServiceSid»: either field would do. */
export const missingFieldName = (warning: string) => warning.split('|').join(' or ')
