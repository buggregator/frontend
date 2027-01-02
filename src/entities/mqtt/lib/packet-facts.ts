import { useFormats } from '@/shared/lib/formats'
import { hexDump } from '@/shared/lib/hex-dump'
import type { MqttPacket, MqttPacketDetail } from '../types'
import { willText } from './client-words'
import { codeHelp } from './code-words'
import { ackWord, packetLine, packetName, senderText } from './packet-words'

const { formatFileSize } = useFormats()

const PROPERTIES: Record<string, string> = {
  content_type: 'Type of the content',
  response_topic: 'Answer goes to',
  expiry_s: 'Expires after, s',
  correlation: 'Number of the question',
  reason: 'The broker says',
  assigned_name: 'Name given by the broker',
  server_reference: 'Other server to use'
}

const propertyRows = (properties: MqttPacketDetail['properties']) =>
  Object.entries(properties ?? {}).flatMap(([name, value]) => {
    if (name === 'user') return (value as [string, string][]).map(([label, text]) => ({ label, value: text }))
    const text = Array.isArray(value) ? value.join(', ') : value
    return [{ label: PROPERTIES[name] ?? name.replace(/_/g, ' '), value: text }]
  })

const listenersText = ({ listeners }: MqttPacketDetail) =>
  listeners.map(({ client, qos }) => `${client}, QoS ${qos}`).join('; ') || 'nobody connected through Buggregator'

const messageRows = (packet: MqttPacket, detail: MqttPacketDetail | null) => [
  { label: 'Topic', value: packet.topic },
  { label: 'QoS', value: packet.qos },
  { label: 'Retained', value: packet.retain ? 'yes' : 'no' },
  { label: 'Size', value: packet.size !== null && formatFileSize(packet.size) },
  packet.dir === 'up'
    ? { label: 'Handed to', value: detail && listenersText(detail) }
    : { label: 'Sent by', value: senderText(packet) }
]

const otherRows = (packet: MqttPacket) => [
  { label: 'Packet', value: packetName(packet) },
  { label: 'Says', value: packetLine(packet) },
  { label: 'Will', value: packet.type === 'CONNECT' && (packet.note?.will ? willText(packet.note.will) : 'none') }
]

/** The names and values of an open packet. */
export const packetRows = (packet: MqttPacket, detail: MqttPacketDetail | null) => {
  const code = packet.ack?.code ?? packet.note?.code
  return [
    ...(packet.type === 'PUBLISH' && !packet.note?.error ? messageRows(packet, detail) : otherRows(packet)),
    { label: 'Answer', value: ackWord(packet)?.text },
    { label: 'What it means', value: code && packet.bad && codeHelp(code, packet.type === 'CONNACK') },
    ...propertyRows(detail?.properties ?? null)
  ].filter(({ value }) => value !== null && value !== undefined && value !== '' && value !== false)
}

/** The content as a person reads it; «» when it is no text. */
export const contentText = (payload: MqttPacketDetail['payload']) => {
  const text = payload?.text ?? ''
  if (!/^\s*[{[]/.test(text)) return { text, language: 'plaintext' }
  try {
    return { text: JSON.stringify(JSON.parse(text), null, 2), language: 'json' }
  } catch {
    return { text, language: 'plaintext' }
  }
}

/** The bytes as a dump, and how much of the packet they are. */
export const bytesFacts = ({ hex, shown, size, hidden }: NonNullable<MqttPacketDetail['bytes']>) => {
  const dump = hexDump(Uint8Array.from(hex.split(' ').filter(Boolean), (b) => parseInt(b, 16)))
  const rest = [
    size !== null && size > shown && `The first ${shown} of ${size.toLocaleString('en-US')} bytes.`,
    hidden.length && `Not kept, * stands in its place: ${hidden.map((h) => h.replace(/_/g, ' ')).join(', ')}.`
  ]
  return { dump, note: rest.filter(Boolean).join(' ') }
}
