import type {
  MqttBreak, MqttClient, MqttClientDetail, MqttPacket, MqttPacketDetail, MqttStatus
} from '../types'

// Answers of /api/mqtt as the server gives them: a shop and a greenhouse behind
// Mosquitto, recorded on 1 January 2027 and shortened.

const at = (s: number) => `2027-01-01T11:20:${String(s).padStart(2, '0')}.000Z`

export const mqttStatusMock: MqttStatus = {
  enabled: true, way: 'proxy', listening: true, why_not: null, address: { port: 1883 },
  upstream: { address: 'mosquitto:1883', tls: false, state: 'answers', error: null, checked_at: at(4) },
  open_to_network: true, clients: 6, online: 3, topics: 17, messages: 2140, dropped: 0
}
export const mqttNoBroker: MqttStatus = {
  ...mqttStatusMock, way: 'none', listening: false, address: { port: null }, upstream: null, clients: 0, online: 0
}
export const mqttBrokerDown: MqttStatus = {
  ...mqttStatusMock, online: 0, upstream: { ...mqttStatusMock.upstream!, state: 'refused', error: 'dial tcp: connection refused' }
}

export const mqttClient = (patch: Partial<MqttClient> = {}): MqttClient => ({
  id: 1, name: 'shop-backend', project: 'default', version: '5.0', transport: 'tcp', login: 'shop',
  addresses: ['172.18.0.10'], state: 'online', since: at(1), sent: 412, recv: 95, refused: 0, breaks: 0,
  links: 1, subs: 1, last_at: at(20), ...patch
})

export const mqttPacket = (patch: Partial<MqttPacket> = {}): MqttPacket => ({
  id: 57, link_id: 1, at: at(22), dir: 'up', type: 'PUBLISH', bad: false, topic: 'shop/orders/created', topic_id: 4,
  message_id: 13, start: '{"number":1043,"total":83.44,"items":["watering can"]}', kind: 'json', size: 54, qos: 1,
  retain: false, again: false, ack: { state: 'ok', by: 'broker', ms: 1.553, code: null }, from: null, note: null, ...patch
})
const NO_MESSAGE = {
  topic: null, topic_id: null, message_id: null, start: null, kind: null, size: null, qos: null, retain: null, again: null, ack: null
}
export const mqttSays = (type: string, patch: Partial<MqttPacket> = {}) => mqttPacket({ ...NO_MESSAGE, type, ...patch })

const connect = (id: number, version: string) =>
  mqttSays('CONNECT', { id, at: at(11), note: { version, keep_alive_s: 60, clean: true, login: 'shop', password: true } })

export const mqttBreak = (patch: Partial<MqttBreak> = {}): MqttBreak => ({
  at: at(14), by: 'network', code: null, reason: null, silent_ms: 3000, will_sent: false, before: [], ...patch
})
const signIn = (version: string, code: number) => mqttBreak({
  at: at(11), by: 'broker', code, silent_ms: 0,
  before: [connect(20, version), mqttSays('CONNACK', { id: 21, at: at(11), dir: 'down', bad: true, note: { code } })]
})
const takenOver = (s: number) => mqttBreak({
  at: at(s), by: 'broker', code: 142, silent_ms: 0,
  before: [mqttSays('DISCONNECT', { id: 100 + s, at: at(s), dir: 'down', bad: true, note: { code: 142 } })]
})

export const mqttDetail = (client: MqttClient, patch: Partial<MqttClientDetail> = {}): MqttClientDetail => ({
  client,
  link: {
    id: 90, address: `${client.addresses[0]}:51544`, library: null, keep_alive_s: 60, clean: true, will: null,
    ack_avg_ms: null, last_ping_at: null
  },
  subs: [], breaks: [], refusals: [], ...patch
})

const shop = mqttClient({ refused: 18 })
const looping = mqttClient({
  id: 2, name: 'stock-sync', state: 'loop', sent: 0, recv: 0, breaks: 42, links: 42, subs: 0,
  addresses: ['172.18.0.10', '172.18.0.12'], last_at: at(25)
})
const door = mqttClient({
  id: 3, name: 'door-1', version: '3.1.1', login: 'greenhouse', state: 'offline', sent: 1, recv: 0, breaks: 1, subs: 0, last_at: at(11)
})
const scale = mqttClient({ id: 4, name: 'old-scale', version: '3.1.1', state: 'offline', sent: 0, recv: 0, refused: 1, breaks: 1, subs: 0 })
const worker = mqttClient({ id: 5, name: 'shop-worker', version: '3.1.1', sent: 95, recv: 407, subs: 2 })
const greenhouse = mqttClient({ id: 6, name: 'greenhouse-1', version: '3.1.1', login: 'greenhouse', sent: 242, recv: 0, subs: 0 })

export const mqttClientsMock = [shop, looping, door, scale, worker, greenhouse]

const DETAILS: Record<number, MqttClientDetail> = {
  1: mqttDetail(shop, {
    link: {
      id: 1, address: '172.18.0.10:51544', library: null, keep_alive_s: 60, clean: true, ack_avg_ms: 1.3, last_ping_at: null,
      will: { topic: 'shop/status', text: 'offline', qos: 1, retain: true }
    },
    subs: [{ filter: 'shop/orders/confirmed', qos: 1, granted: 1, code: null }],
    refusals: [{ topic: 'shop/admin/prices', code: 135, count: 18, last_at: at(19) }]
  }),
  2: mqttDetail(looping, { breaks: [24, 20, 16, 12, 8, 4].map(takenOver) }),
  3: mqttDetail(door, { breaks: [mqttBreak({ silent_ms: 22_000, will_sent: true })] }),
  4: mqttDetail(scale, { breaks: [signIn('3.1.1', 4)] }),
  5: mqttDetail(worker, {
    subs: [{ filter: 'shop/orders/#', qos: 1, granted: 1, code: null }, { filter: 'greenhouse/+/climate', qos: 0, granted: 0, code: null }]
  }),
  6: mqttDetail(greenhouse)
}
DETAILS[3].link!.keep_alive_s = 15
export const mqttDetailMock = (id: number) => DETAILS[id] ?? null

export const mqttTalkMock: MqttPacket[] = [
  mqttPacket({
    id: 62, at: at(23), dir: 'down', topic: 'shop/orders/confirmed', start: '{"number":1043}', size: 15,
    ack: { state: 'ok', by: 'app', ms: 0.458, code: null }, from: { client: 'shop-worker', client_id: 5, by: 'link', sure: true }
  }),
  mqttPacket({
    id: 60, topic: 'shop/admin/prices', start: '{"sku":"BASIL-01","price":3.5}', size: 31, bad: true,
    ack: { state: 'refused', by: 'broker', ms: 1.4, code: 135 }
  }),
  mqttPacket(),
  mqttSays('SUBACK', { id: 22, at: at(11), dir: 'down', note: { codes: [1] } }),
  mqttSays('SUBSCRIBE', { id: 10, at: at(10), note: { filters: [{ filter: 'shop/orders/confirmed', qos: 1 }] } }),
  mqttPacket({
    id: 9, at: at(10), topic: 'shop/status', start: 'online', kind: 'word', size: 6, retain: true, ack: { state: 'ok', by: 'broker', ms: 2.1, code: null }
  }),
  mqttSays('CONNACK', { id: 8, at: at(10), dir: 'down', note: { code: 0 } }),
  connect(1, '5.0')
]

export const mqttPacketMock = (id: number): MqttPacketDetail => {
  const packet = mqttTalkMock.find((p) => p.id === id) ?? mqttPacket({ id })
  const isMessage = packet.type === 'PUBLISH'
  return {
    packet,
    properties: { content_type: isMessage ? 'application/json' : null, response_topic: null, expiry_s: null, user: isMessage ? [['trace', 'ab1043']] : [] },
    payload: isMessage ? { text: packet.start, base64: null, size: packet.size ?? 0, truncated: false } : null,
    bytes: {
      hex: '32 2f 00 11 73 68 6f 70 2f 61 64 6d 69 6e 2f 70 72 69 63 65 73 00 01 7b 22', shown: 25, size: 54,
      hidden: packet.type === 'CONNECT' ? ['password'] : []
    },
    listeners: packet.dir === 'up' && !packet.bad && isMessage ? [{ client: 'shop-worker', qos: 1 }] : [],
    listeners_online: 1
  }
}
