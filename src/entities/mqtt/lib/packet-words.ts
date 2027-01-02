import type { MqttPacket } from '../types'
import { breakTitle } from './break-words'
import { codeTag, codeText } from './code-words'

/** «sku: BASIL-01, price: 3.5» of the first characters of a content. */
export const contentLine = ({ kind, start, size, retain }: Pick<MqttPacket, 'kind' | 'start' | 'size' | 'retain'>) => {
  if (kind === 'empty') return retain ? 'empty: the kept value is forgotten' : 'empty'
  if (kind === 'bytes') return `${size ?? 0} bytes, not a text`
  if (!start || kind !== 'json') return start ?? ''
  try {
    const value = JSON.parse(start)
    if (value === null || typeof value !== 'object' || Array.isArray(value)) return start
    return Object.entries(value).map(([k, v]) => `${k}: ${JSON.stringify(v)}`).join(', ')
  } catch {
    // Cut in the middle: as it is.
    return start
  }
}

const refused = (code: number) => `${codeText(code)}, ${codeTag(code)}`

/** What a packet that is no message says. */
export const packetLine = ({ type, dir, note, bad }: MqttPacket): string => {
  if (!note) return type === 'DISCONNECT' && dir === 'up' ? 'goodbye' : ''
  if (note.error) return `cannot be read: ${note.error}`
  const { code } = note
  const filters = (note.filters ?? []).map(({ filter, qos }) => (qos === undefined ? filter : `${filter}, QoS ${qos}`)).join('; ')
  switch (type) {
    case 'CONNECT':
      return [
        note.version && `MQTT ${note.version}`,
        note.login ? `as ${note.login}` : 'without a login',
        note.keep_alive_s && `sign of life every ${note.keep_alive_s} s`
      ].filter(Boolean).join(', ')
    case 'CONNACK':
      if (note.by === 'buggregator') return 'the broker could not be reached, Buggregator answered in its place'
      return bad && code !== undefined ? `not let in: ${refused(code)}` : 'let in'
    case 'SUBSCRIBE':
      return `wants to hear ${filters}`
    case 'UNSUBSCRIBE':
      return `no longer wants ${filters}`
    case 'SUBACK':
      return bad && code !== undefined ? `refused: ${refused(code)}` : 'granted'
    case 'DISCONNECT':
      if (dir === 'up') return code === 4 ? 'goodbye, but its will is to be sent' : code ? refused(code) : 'goodbye'
      return code ? `the broker ends it: ${refused(code)}` : 'the broker ends it'
    case 'closed':
      if (note.by === 'buggregator') return 'Buggregator was stopped'
      return breakTitle({ by: note.by === 'broker' ? 'broker' : 'network', code: code ?? null, reason: note.reason ?? null })
    default:
      return code ? refused(code) : ''
  }
}

export const packetName = ({ type }: Pick<MqttPacket, 'type'>) => (type === 'closed' ? 'Connection ended' : type)

type Outcome = { tone: 'ok' | 'err' | 'warn' | 'dim'; text: string }

/** What the other side said to a message. */
export const ackWord = ({ ack }: Pick<MqttPacket, 'ack'>): Outcome | null => {
  if (!ack) return null
  const took = ack.ms === null ? '' : `, ${ack.ms.toFixed(1)} ms`
  switch (ack.state) {
    case 'none': return { tone: 'dim', text: 'QoS 0, no answer' }
    case 'waiting': return { tone: 'warn', text: 'waiting…' }
    case 'lost': return { tone: 'err', text: 'no answer, the connection ended' }
    case 'refused': return { tone: 'err', text: `refused: ${ack.code === null ? 'no reason' : refused(ack.code)}` }
    default: return { tone: 'ok', text: `${ack.by === 'app' ? 'app: got it' : 'accepted'}${took}` }
  }
}

/** Who sent what the broker handed over. */
export const senderText = ({ from }: Pick<MqttPacket, 'from'>) => {
  if (!from) return ''
  if (!from.client && from.by === 'unknown') return 'unknown: it does not go through Buggregator'
  // The server forgets the oldest clients, and keeps what they sent.
  const name = from.client ?? 'a client that is no longer kept'
  const who = from.by === 'will' ? `the will of ${name}` : name
  return from.sure ? who : `${who}, most likely`
}
