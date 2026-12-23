import type { PhoneOs } from './phone'

export type CutPlace = 'short' | 'full' | 'list'

// How many characters of the text are seen in each place of each phone; a
// place is absent while it is not measured.
export type TextCuts = Record<PhoneOs, Partial<Record<CutPlace, number>>>

/** Not between the two halves of an emoji. */
const wholeCharacter = (text: string, at: number) =>
  at > 0 && /[\uD800-\uDBFF]/.test(text[at - 1]) ? at - 1 : at

/**
 * The number of characters a clamped element shows, by its drawn lines: the
 * last one before «…». null: nothing to measure.
 */
export const visibleLength = (el: Element): number | null => {
  const node = el.firstChild
  if (!(node instanceof Text) || typeof Range.prototype.getClientRects !== 'function') return null

  const text = node.data
  const bottom = el.getBoundingClientRect().bottom + 2
  const range = document.createRange()
  const fits = (length: number) => {
    range.setStart(node, 0)
    range.setEnd(node, length)
    const last = [...range.getClientRects()].at(-1)
    return !last || last.bottom <= bottom
  }

  if (fits(text.length)) return text.length
  let shown = 0
  let hidden = text.length
  while (hidden - shown > 1) {
    const middle = (shown + hidden) >> 1
    if (fits(middle)) shown = middle
    else hidden = middle
  }
  // The last seen character gives its place to «…».
  return wholeCharacter(text, Math.max(0, shown - 1))
}
