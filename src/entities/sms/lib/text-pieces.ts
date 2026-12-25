import { linkSpans, numberSpans, type TextSpan } from '@/shared/lib/message-text/message-code'
import { PHONES, type PhoneOs } from './phone'
import { unfilledSpans, type SmsFacts } from './sms-facts'
import type { TextCuts } from './text-cut'

// The text of the SMS split for drawing: pieces with a mark each, and notes
// between them. Pieces are drawn as text, never as HTML.

export type TextMark = 'code' | 'link' | 'unfilled' | 'foreign'

export type TextPiece =
  | { kind: 'text'; text: string; mark?: TextMark }
  // The notification of this phone ends about here.
  | { kind: 'cut'; phone: string }
  // A new paid part starts.
  | { kind: 'part'; number: number }

// More kinds of foreign characters than this is a language, not a slip.
const MAX_FOREIGN = 3

export const marksForeign = ({ count }: SmsFacts) => count.unicode && count.foreign.length <= MAX_FOREIGN

const everyPlace = (text: string, word: string): TextSpan[] => {
  const spans: TextSpan[] = []
  for (let at = text.indexOf(word); at !== -1; at = text.indexOf(word, at + word.length)) {
    spans.push({ start: at, end: at + word.length })
  }
  return spans
}

const marked = (spans: TextSpan[], mark: TextMark) => spans.map((span) => ({ ...span, mark }))

/** Marks of the text, the first one wins where two meet. */
const textMarks = (text: string, facts: SmsFacts) => [
  ...marked(facts.code ? numberSpans(text, facts.code.value) : [], 'code'),
  ...marked(linkSpans(text), 'link'),
  ...marked(unfilledSpans(text), 'unfilled'),
  ...marked(marksForeign(facts) ? facts.count.foreign.flatMap((c) => everyPlace(text, c)) : [], 'foreign')
]

type Note = { at: number; piece: TextPiece }

const cutNotes = (text: string, cuts: TextCuts): Note[] =>
  (Object.keys(PHONES) as PhoneOs[]).flatMap((os) => {
    const at = cuts[os].short
    return at !== undefined && at < text.length ? [{ at, piece: { kind: 'cut', phone: PHONES[os].name } as const }] : []
  })

const partNotes = ({ count }: SmsFacts): Note[] =>
  count.starts.map((at, i) => ({ at, piece: { kind: 'part', number: i + 2 } }))

/** The bubble has marks only; the text of the page also has the notes, with `cuts`. */
export const textPieces = (text: string, facts: SmsFacts, cuts?: TextCuts): TextPiece[] => {
  const marks = textMarks(text, facts)
  const notes = cuts ? [...cutNotes(text, cuts), ...partNotes(facts)] : []
  const borders = [
    ...new Set([0, text.length, ...marks.flatMap((m) => [m.start, m.end]), ...notes.map((n) => n.at)])
  ].sort((a, b) => a - b)

  return borders.flatMap((start, i) => {
    const pieces = notes.filter((n) => n.at === start).map((n) => n.piece)
    const end = borders[i + 1]
    if (end === undefined) return pieces
    const mark = marks.find((m) => m.start <= start && m.end >= end)?.mark
    return [...pieces, { kind: 'text', text: text.slice(start, end), mark }]
  })
}
