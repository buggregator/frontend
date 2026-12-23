/// <reference lib="es2022.intl" />
// How many SMS a text is sent as (GSM 03.38). One part holds 160 basic
// characters, or 70 when a single character is outside the basic alphabet;
// a longer text is cut into parts of 153 or 67.
const GSM_BASIC = new Set(
  '@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !"#¤%&\'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà'
)
// Sent as two characters each.
const GSM_EXTENDED = new Set('^{}\\[~]|€\f')

// Characters editors put in by themselves, and the plain ones that keep the
// SMS in the basic alphabet.
const PLAIN: Record<string, string> = {
  '’': "'",
  '‘': "'",
  '“': '"',
  '”': '"',
  '„': '"',
  '–': '-',
  '—': '-',
  '…': '...',
  '\u00a0': ' '
}

// Characters nobody would see in quotes.
const INVISIBLE: Record<string, string> = {
  '\t': 'tab',
  ' ': 'space',
  '\u00a0': 'no-break space',
  '\u00ad': 'soft hyphen',
  '\u2009': 'thin space',
  '\u200b': 'zero-width space',
  '\u200d': 'zero-width joiner',
  '\u202f': 'narrow no-break space',
  '\ufe0f': 'emoji style mark',
  '\ufeff': 'byte order mark'
}

/** The name of a character that cannot be seen; null: it can be shown itself. */
export const invisibleName = (character: string): string | null => {
  if (character in INVISIBLE) return INVISIBLE[character]
  if (!/^[\p{C}\p{Z}\p{M}]$/u.test(character)) return null
  return `U+${character.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')}`
}

const segmenter = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter() : null

/** Characters as a reader counts them: a family emoji is one. */
export const readerLength = (text: string): number => {
  let length = 0
  for (const _ of segmenter?.segment(text) ?? text) length++
  return length
}

export type SmsParts = {
  unicode: boolean
  // Characters as the reader counts them, and as the network does.
  characters: number
  units: number
  parts: number
  // How much fits in one part of this SMS.
  perPart: number
  left: number
  // Where parts 2, 3, … start in the text.
  starts: number[]
  // How full each part is, 0 to 1.
  fill: number[]
  // The characters that make it Unicode, each once.
  foreign: string[]
}

export const countParts = (text: string): SmsParts => {
  const chars = [...text]
  const foreign = [...new Set(chars.filter((c) => !GSM_BASIC.has(c) && !GSM_EXTENDED.has(c)))]
  const unicode = foreign.length > 0
  const unitsOf = (c: string) => {
    if (unicode) return c.length
    return GSM_EXTENDED.has(c) ? 2 : 1
  }
  const units = chars.reduce((sum, c) => sum + unitsOf(c), 0)
  const single = unicode ? 70 : 160
  const base = { unicode, characters: readerLength(text), units, foreign }

  if (units <= single) {
    return { ...base, parts: units ? 1 : 0, perPart: single, left: single - units, starts: [], fill: units ? [units / single] : [] }
  }

  const perPart = unicode ? 67 : 153
  const starts: number[] = []
  const fill: number[] = []
  let used = 0
  let at = 0
  for (const c of chars) {
    // A character of two units is never split between parts.
    if (used + unitsOf(c) > perPart) {
      starts.push(at)
      fill.push(used / perPart)
      used = 0
    }
    used += unitsOf(c)
    at += c.length
  }
  fill.push(used / perPart)

  return { ...base, parts: fill.length, perPart, left: perPart - used, starts, fill }
}

export type PlainText = { replacements: string[]; parts: number }

/** The same text with plain quotes, dashes and dots; null when that cannot make it GSM-7. */
export const plainVersion = (text: string, { foreign }: SmsParts): PlainText | null => {
  if (!foreign.length || !foreign.every((c) => c in PLAIN)) return null
  return {
    replacements: [...new Set(foreign.map((c) => PLAIN[c]))],
    parts: countParts([...text].map((c) => PLAIN[c] ?? c).join('')).parts
  }
}
