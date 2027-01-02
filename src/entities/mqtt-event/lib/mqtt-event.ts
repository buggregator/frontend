import { normalizeEvent } from '@/shared/lib/normalize-event'
import { EventTypes, RouteName, type EventSummary, type NormalizedEvent, type ServerEvent } from '@/shared/types'
import type { MqttPayload } from '../types'

const many = (n: number, one: string) => `${n.toLocaleString('en-US')} ${one}${n === 1 ? '' : 's'}`

// The codes met most, in words: the card is part of the first load. All of them
// are on the page of the client.
const WORDS: Record<number, string> = {
  4: 'bad user name or password',
  5: 'not authorized',
  0x86: 'bad user name or password',
  0x87: 'not authorized',
  0x8e: 'another connection came with the same name'
}
const codeOf = (code: number | null) => {
  if (!code) return ''
  const tag = code < 0x80 ? `code ${code}` : `0x${code.toString(16).toUpperCase()}`
  return `: ${WORDS[code] ? `${WORDS[code]}, ` : ''}${tag}`
}

type Said = { state: string; text: string }
const said = ({ state, bad, problem }: MqttPayload): Said => {
  if (!bad) return { state: state === 'online' ? 'connected' : 'disconnected', text: '' }
  if (!problem) return { state: 'had trouble', text: '' }
  const { kind, type, topic, code, by, reason } = problem
  const why = codeOf(code)
  if (kind === 'faulty') return { state: 'faulty packet', text: `A packet that cannot be read, ${type}` }
  // With no broker behind it Buggregator answers the sign-in itself.
  if (reason?.startsWith('broker_') || (type === 'CONNACK' && by === 'buggregator')) return { state: 'no broker', text: 'The broker could not be reached' }
  if (type === 'CONNACK') return { state: 'not let in', text: `The broker did not let it in${why}` }
  if (kind === 'broke' && by !== 'broker') return { state: 'link lost', text: 'Gone without a goodbye' }
  if (kind === 'broke' || type === 'DISCONNECT') return { state: 'link lost', text: `The broker closed the connection${why}` }
  if (type === 'SUBACK') return { state: 'refused', text: `May not listen${topic ? ` to ${topic}` : ''}${why}` }
  return { state: 'refused', text: `Refused${topic ? ` at ${topic}` : ''}${why}` }
}

/** «412 messages sent, 95 received, listens to 1 topic». */
export const mqttTraffic = ({ sent, recv, subs, refused, breaks }: MqttPayload) =>
  [
    `${many(sent, 'message')} sent`,
    `${recv.toLocaleString('en-US')} received`,
    subs > 0 && `listens to ${many(subs, 'topic')}`,
    refused > 0 && `${refused.toLocaleString('en-US')} refused`,
    breaks > 1 && many(breaks, 'break')
  ].filter(Boolean).join(', ')

/** What the card, the row and the page of a client say: first what went wrong. */
export const mqttSummary = (payload: MqttPayload): EventSummary => {
  const { state, text } = said(payload)
  return {
    kind: 'MQTT',
    title: payload.name || '(no name)',
    line: text || mqttTraffic(payload),
    state,
    ...(payload.bad && { tone: 'err' as const })
  }
}

/** Where its talk with the broker is. */
export const mqttEventLink = ({ client_id }: MqttPayload) => ({ name: RouteName.MqttConnections, query: { client: String(client_id) } })

export const normalizeMqttEvent = (event: ServerEvent<MqttPayload>): NormalizedEvent<MqttPayload> =>
  normalizeEvent(event, { type: EventTypes.Mqtt, labels: [said(event.payload).state] })
