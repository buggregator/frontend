import type { ValueLine } from './value-lines'

export type DiffLine = ValueLine & { is?: 'was' | 'now' }

// Past this many changed lines the part between the first and the last of them is
// shown as a whole: to find the shortest way would take longer than a person waits.
const MOST_CHANGES = 2000

const as = (is: 'was' | 'now') => (line: ValueLine): DiffLine => ({ ...line, is })

// The shortest way from one to the other (Myers, as in `git diff`): for each
// number of changes the furthest line reached on every diagonal.
const middle = (was: ValueLine[], now: ValueLine[]): DiffLine[] => {
  const most = Math.min(MOST_CHANGES, was.length + now.length)
  const far = new Int32Array(2 * most + 3)
  const mid = most + 1
  const steps: Int32Array[] = []
  const isDown = (k: number, d: number, at: Int32Array, zero: number) => k === -d || (k !== d && at[zero + k - 1] < at[zero + k + 1])

  const reach = () => {
    for (let d = 0; d <= most; d++) {
      // Only the diagonals that the next step looks at.
      steps.push(far.slice(mid - d - 1, mid + d + 2))
      for (let k = -d; k <= d; k += 2) {
        let i = isDown(k, d, far, mid) ? far[mid + k + 1] : far[mid + k - 1] + 1
        while (i < was.length && i - k < now.length && was[i].text === now[i - k].text) i++
        far[mid + k] = i
        if (i >= was.length && i - k >= now.length) return d
      }
    }
    return -1
  }
  const changes = reach()
  if (changes < 0) return [...was.map(as('was')), ...now.map(as('now'))]

  // And back along it.
  const out: DiffLine[] = []
  let i = was.length
  let j = now.length
  for (let d = changes; d > 0; d--) {
    const at = steps[d]
    const k = i - j
    const down = isDown(k, d, at, d + 1)
    const from = down ? at[d + 1 + k + 1] : at[d + 1 + k - 1]
    const start = down ? from : from + 1
    while (i > start) {
      out.push(now[--j])
      i--
    }
    out.push(down ? as('now')(now[--j]) : as('was')(was[--i]))
  }
  while (j > 0) out.push(now[--j])
  return out.reverse()
}

/** What changed, line by line. A comma at the end of a line is no change. */
export const diffLines = (was: ValueLine[], now: ValueLine[]): DiffLine[] => {
  const most = Math.min(was.length, now.length)
  let head = 0
  while (head < most && was[head].text === now[head].text) head++
  let tail = 0
  while (tail < most - head && was[was.length - 1 - tail].text === now[now.length - 1 - tail].text) tail++
  return [
    ...now.slice(0, head),
    ...middle(was.slice(head, was.length - tail), now.slice(head, now.length - tail)),
    ...now.slice(now.length - tail)
  ]
}

export const countChanges = (lines: DiffLine[]) => ({
  added: lines.filter(({ is }) => is === 'now').length,
  removed: lines.filter(({ is }) => is === 'was').length
})

// A value this long is read whole.
const FEW_LINES = 60
const AROUND = 3

/** A long difference without the long runs of lines that are the same. */
export const foldSame = (lines: DiffLine[]): DiffLine[] => {
  if (lines.length <= FEW_LINES || lines.every(({ is }) => !is)) return lines
  const near = new Uint8Array(lines.length)
  lines.forEach(({ is }, i) => is && near.fill(1, Math.max(0, i - AROUND), i + AROUND + 1))
  const out: DiffLine[] = []
  for (let i = 0; i < lines.length; i++) {
    let end = i
    while (end < lines.length && !near[end]) end++
    // One line in place of one saves nothing.
    if (end - i > 1) {
      out.push({ text: `… ${(end - i).toLocaleString('en-US')} lines are the same`, comma: '', field: null })
      i = end - 1
    } else out.push(lines[i])
  }
  return out
}
