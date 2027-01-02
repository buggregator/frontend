import type {
  MqttBreak, MqttChartData, MqttClient, MqttClientDetail, MqttMessage, MqttPacket, MqttPacketDetail, MqttPoint, MqttStatus, MqttTopic, MqttTopicDetail
} from '../types'

// Answers of /api/mqtt as the server gives them: a shop and a greenhouse behind
// Mosquitto, recorded on 1 January 2027 and shortened.

const at = (s: number) => `2027-01-01T11:20:${String(s).padStart(2, '0')}.000Z`

export const mqttStatusMock: MqttStatus = {
  enabled: true, way: 'proxy', listening: true, why_not: null, address: { port: 1883 },
  upstream: { address: 'mosquitto:1883', tls: false, state: 'answers', error: null, checked_at: at(4) },
  password: false, open_to_network: true, clients: 6, online: 3, topics: 17, messages: 2140, dropped: 0, max_messages: 1000
}
// Without MQTT_UPSTREAM: Buggregator is the broker itself.
export const mqttBuiltInMock: MqttStatus = { ...mqttStatusMock, way: 'broker', upstream: null }
export const mqttOffMock: MqttStatus = {
  ...mqttBuiltInMock, way: 'none', listening: false, why_not: 'off', address: { port: null }, open_to_network: false, clients: 0, online: 0
}
export const mqttPortTakenMock: MqttStatus = {
  ...mqttBuiltInMock, listening: false, why_not: 'port_taken', open_to_network: false, clients: 0, online: 0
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

// ---- topics ---------------------------------------------------------------------
type TopicPatch = Partial<Omit<MqttTopic, 'last'>> & { last?: Partial<MqttTopic['last']> }
export const mqttTopic = ({ last, ...patch }: TopicPatch = {}): MqttTopic => ({
  id: 1, name: 'greenhouse/1/climate', count: 242, per_minute: 30, retained: false, qos: 0, ...patch,
  last: { id: 500, at: at(22), start: '{"temperature":22.4,"humidity":61}', kind: 'json', size: 34, client: 'greenhouse-1', ...last }
})
const shopTopic = (id: number, name: string, start: string, patch: TopicPatch = {}) =>
  mqttTopic({ id, name: `shop/${name}`, count: 95, qos: 1, ...patch, last: { start, client: 'shop-backend', ...patch.last } })

export const mqttTopicsMock: MqttTopic[] = [
  mqttTopic({ id: 7, name: 'devices/door-1/state', count: 2, retained: true, last: { start: 'offline', kind: 'word', size: 7, client: 'door-1' } }),
  mqttTopic(),
  mqttTopic({ id: 2, name: 'greenhouse/1/photo', count: 48, last: { start: '', kind: 'bytes', size: 12 } }),
  mqttTopic({ id: 3, name: 'greenhouse/1/pump/state', count: 12, retained: true, last: { start: 'on', kind: 'word', size: 2, client: 'pump-1' } }),
  shopTopic(5, 'admin/prices', '{"sku":"BASIL-01","price":3.5}', { count: 18 }),
  shopTopic(6, 'orders/confirmed', '{"number":1043}', { last: { client: 'shop-worker' } }),
  shopTopic(4, 'orders/created', '{"number":1043,"total":83.44,"items":["watering can"]}'),
  shopTopic(8, 'status', 'online', { count: 1, retained: true, last: { kind: 'word' } })
]

const CONTENTS: Record<number, (n: number) => Partial<MqttMessage>> = {
  1: (n) => ({ text: `{"temperature":${(22 + Math.sin(n / 2)).toFixed(1)},"humidity":61}` }),
  2: () => ({ kind: 'bytes', text: null, base64: '/9j/4AAQSkZJRgAB' }),
  3: (n) => ({ kind: 'word', text: n % 2 ? 'off' : 'on' }),
  4: (n) => ({ text: `{"number":${1043 - n},"total":83.44,"items":["watering can"]}` })
}
const topicOf = (id: number) => mqttTopicsMock.find((topic) => topic.id === id)

export const mqttMessage = (patch: Partial<MqttMessage> = {}): MqttMessage => ({
  id: 500, topic: 'greenhouse/1/climate', topic_id: 1, at: at(22), from: { client: 'greenhouse-1', client_id: 6, by: 'link', sure: true },
  qos: 0, retain: false, kind: 'json', size: 34, truncated: false, text: '{"temperature":22.4,"humidity":61}', base64: null, heard: 1, ...patch
})
/** The kept messages of a topic, the newest first. */
export const mqttMessagesMock = (id: number, count = 12): MqttMessage[] => {
  const topic = topicOf(id)
  if (!topic) return []
  const sender = mqttClientsMock.find(({ name }) => name === topic.last.client)
  return Array.from({ length: Math.min(count, topic.count) }, (_, n) => mqttMessage({
    id: 500 - n, topic: topic.name, topic_id: id, at: at(22 - Math.min(n, 22)), qos: topic.qos, kind: topic.last.kind, size: topic.last.size,
    retain: topic.retained, text: topic.last.start, from: { client: topic.last.client, client_id: sender?.id ?? null, by: 'link', sure: true },
    ...CONTENTS[id]?.(n)
  }))
}

const NUMBERS: Record<number, string[]> = { 1: ['humidity', 'temperature'], 3: [''], 4: ['number', 'total'], 5: ['price'], 6: ['number'], 7: [''], 8: [''] }
export const mqttTopicMock = (id: number): MqttTopicDetail | null => {
  const topic = topicOf(id)
  if (!topic) return null
  const [{ from }] = mqttMessagesMock(id, 1)
  const senders = [{ client: from.client, client_id: from.client_id, by: from.by, count: topic.count }]
  if (id === 7) senders.push({ client: 'door-1', client_id: 3, by: 'will', count: 1 }, { client: null, client_id: null, by: 'unknown', count: 1 })
  return { topic, senders, numbers: NUMBERS[id] ?? [], listeners: null }
}

/** Five minutes up to `until`, unix seconds. */
export const mqttNumbersMock = (id: number, until = Date.parse(at(22)) / 1000): MqttChartData => {
  const isWord = topicOf(id)?.last.kind === 'word'
  const value = (i: number): MqttPoint[1] => (isWord ? (Math.floor(i / 4) % 2) : Number((22 + 3 * Math.sin(i / 6)).toFixed(1)))
  const points = Array.from({ length: 31 }, (_, i): MqttPoint => {
    const v = value(i)
    return [until - 300 + i * 10, v, v, v, isWord ? ['off', 'on'][v] : null]
  })
  return {
    from: new Date((until - 300) * 1000).toISOString(), until: new Date(until * 1000).toISOString(), step_s: 1,
    data: [{ mode: isWord ? 'step' : 'line', lines: [{ topic: topicOf(id)?.name ?? '', points }] }]
  }
}
