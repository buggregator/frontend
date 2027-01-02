import { hexDump } from '@/shared/lib/hex-dump'
import type { MqttMessage } from '../types'

// A line of a value. field: what stands in it, as the server names it for a
// chart: «a.b» is a field in a field, «» the whole value; null: no single value.
export type ValueLine = { text: string; comma: string; field: string | null }
type Said = Pick<MqttMessage, 'kind' | 'text' | 'base64'>

const line = (text: string, field: string | null = null): ValueLine => ({ text, comma: '', field })

const TOKENS = /"(?:[^"\\]|\\.)*"|[{}[\],:]|[^\s{}[\],:"]+/g

// Printed from the text and not from the parsed value: a number stays as it was
// written, however long.
const jsonLines = (json: string): ValueLine[] => {
  const lines: ValueLine[] = []
  // names: null inside a list, a chart has no name for what is in it.
  const inside: { isList: boolean; names: string[] | null }[] = []
  const tokens = json.match(TOKENS) ?? []
  let now = line('')
  let isKey = false
  let names: string[] | null = []
  const begin = () => (now = line('  '.repeat(inside.length)))
  const nextName = () => {
    const at = inside.at(-1)
    isKey = !!at && !at.isList
    names = at ? (at.isList ? null : at.names) : []
  }

  tokens.forEach((token, i) => {
    if (token === '{' || token === '[') {
      now.text += token
      if (tokens[i + 1] === '}' || tokens[i + 1] === ']') return
      lines.push(now)
      inside.push({ isList: token === '[', names })
      begin()
      nextName()
    } else if (token === '}' || token === ']') {
      if (tokens[i - 1] !== '{' && tokens[i - 1] !== '[') {
        lines.push(now)
        inside.pop()
        begin()
      }
      now.text += token
    } else if (token === ',') {
      now.comma = ','
      lines.push(now)
      begin()
      nextName()
    } else if (token === ':') {
      now.text += ': '
    } else {
      now.text += token
      if (isKey) {
        names = names && [...names, JSON.parse(token) as string]
        isKey = false
      } else now.field = names && names.join('.')
    }
  })
  return [...lines, now]
}

const isJson = (text: string) => {
  try {
    JSON.parse(text)
    return true
  } catch {
    return false
  }
}

export const bytesOf = ({ text, base64 }: Pick<MqttMessage, 'text' | 'base64'>) =>
  base64 === null ? new TextEncoder().encode(text ?? '') : Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))

/** A content line by line: JSON spread out, bytes as a dump, a text as it is. */
export const valueLines = (said: Said): ValueLine[] => {
  if (said.base64 !== null) return hexDump(bytesOf(said)).split('\n').map((text) => line(text))
  const text = said.text ?? ''
  if (said.kind === 'empty' || !text) return []
  if (said.kind === 'json' && isJson(text)) return jsonLines(text)
  const rows = text.split(/\r?\n/)
  return rows.map((row) => line(row, rows.length === 1 ? '' : null))
}
