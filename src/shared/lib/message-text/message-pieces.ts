import { linkSpans, numberSpans } from './message-code'

export type MessagePiece = { text: string; mark?: 'code' | 'link' }

export const paragraphsOf = (text: string): string[] =>
  text.replace(/\r\n?/g, '\n').trim().split(/\n{2,}/)

/** A paragraph cut at its links and its code. Pieces are drawn as text, never as HTML. */
export const messagePieces = (text: string, code = ''): MessagePiece[] => {
  const links = linkSpans(text).map((span) => ({ ...span, mark: 'link' as const }))
  const codes = (code ? numberSpans(text, code) : [])
    .filter((c) => !links.some((l) => l.start <= c.start && c.end <= l.end))
    .map((span) => ({ ...span, mark: 'code' as const }))

  const pieces: MessagePiece[] = []
  let at = 0
  for (const { start, end, mark } of [...links, ...codes].sort((a, b) => a.start - b.start)) {
    if (start > at) pieces.push({ text: text.slice(at, start) })
    pieces.push({ text: text.slice(start, end), mark })
    at = end
  }
  if (at < text.length) pieces.push({ text: text.slice(at) })
  return pieces
}
