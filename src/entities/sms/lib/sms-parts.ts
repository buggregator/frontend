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
  const base = { unicode, characters: chars.length, units, foreign }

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
