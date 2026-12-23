// highlight.js returns flat text, five escaped characters (one entity each)
// and <span class="…"> tags. These helpers work on exactly that markup.
const PIECE = /<[^>]*>|&[^;]+;|\n|[^<&\n]+/g

export type CodeRange = { start: number; end: number }

// Wraps ranges of the code (offsets in the plain text, sorted, not
// overlapping) in `<span class="code-mark" data-mark="index">`. A range that
// crosses a token becomes several spans with the same index.
export const markHtml = (html: string, ranges: CodeRange[]): string => {
  if (!ranges.length) return html
  let at = 0
  let i = 0
  return html.replace(PIECE, (piece) => {
    if (piece.startsWith('<')) return piece
    const length = piece.startsWith('&') ? 1 : piece.length
    const from = at
    at += length

    let out = ''
    let done = 0
    while (i < ranges.length && ranges[i].start < at) {
      const start = Math.max(ranges[i].start - from, done)
      const end = Math.min(ranges[i].end - from, length)
      if (end > start) {
        // An entity is one character: it is marked whole.
        const text = length === piece.length ? piece.slice(start, end) : piece
        out += `${piece.slice(done, start)}<span class="code-mark" data-mark="${i}">${text}</span>`
        done = end
      }
      if (ranges[i].end > at) break
      i += 1
    }
    if (!done) return piece
    return length === piece.length ? out + piece.slice(done) : out
  })
}

// One HTML string per line: a token that spans lines (a comment, a heredoc)
// is closed at the line end and opened again on the next line.
export const splitHtmlLines = (html: string): string[] => {
  const lines = ['']
  const open: string[] = []
  for (const [piece] of html.matchAll(PIECE)) {
    if (piece === '\n') {
      lines[lines.length - 1] += '</span>'.repeat(open.length)
      lines.push(open.join(''))
      continue
    }
    if (piece === '</span>') open.pop()
    else if (piece.startsWith('<')) open.push(piece)
    lines[lines.length - 1] += piece
  }
  return lines
}
