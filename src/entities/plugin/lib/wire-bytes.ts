// Bytes of a port as a person reads them: as text when they are text, else as a
// hex dump. The server gives them in base64.

// More than anybody reads; a message may have 1 MB.
const MAX_SHOWN = 16 * 1024

export type WireBytes = {
  size: number
  isCut: boolean
  // null: these bytes are no text.
  text: string | null
  hex: string
}

const toBytes = (base64: string): Uint8Array => {
  try {
    return Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))
  } catch {
    return new Uint8Array()
  }
}

// Our cut may go through a character: `stream` leaves it out. Bytes that end
// inside one by themselves are no text.
const readText = (bytes: Uint8Array, isCut: boolean): string | null => {
  try {
    const text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes, { stream: isCut })
    // eslint-disable-next-line no-control-regex -- a control character says that this is no text
    return /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(text) ? null : text
  } catch {
    return null
  }
}

const hexDump = (bytes: Uint8Array): string => {
  const lines: string[] = []
  for (let at = 0; at < bytes.length; at += 16) {
    const row = [...bytes.subarray(at, at + 16)]
    const digits = row.map((b) => b.toString(16).padStart(2, '0')).join(' ')
    const signs = row.map((b) => (b > 31 && b < 127 ? String.fromCharCode(b) : '.')).join('')
    lines.push(`${at.toString(16).padStart(4, '0')}  ${digits.padEnd(47)}  ${signs}`)
  }
  return lines.join('\n')
}

export const wireBytes = (base64 = ''): WireBytes => {
  const all = toBytes(base64)
  const shown = all.subarray(0, MAX_SHOWN)
  const isCut = all.length > shown.length
  return { size: all.length, isCut, text: readText(shown, isCut), hex: hexDump(shown) }
}
