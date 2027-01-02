/** Lines of 16 bytes: where the line begins, the bytes, the characters among them. */
export const hexDump = (bytes: Uint8Array): string => {
  const lines: string[] = []
  for (let at = 0; at < bytes.length; at += 16) {
    const row = [...bytes.subarray(at, at + 16)]
    const digits = row.map((b) => b.toString(16).padStart(2, '0')).join(' ')
    const signs = row.map((b) => (b > 31 && b < 127 ? String.fromCharCode(b) : '.')).join('')
    lines.push(`${at.toString(16).padStart(4, '0')}  ${digits.padEnd(47)}  ${signs}`)
  }
  return lines.join('\n')
}
