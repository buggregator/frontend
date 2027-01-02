// The answers of /api/mqtt (design #14799, server #14839). A field that does not
// apply is null, never missing.

export type MqttUpstream = {
  address: string
  tls: boolean
  // null: nobody has looked yet.
  state: 'answers' | 'refused' | 'timeout' | 'tls_failed' | 'unknown_host' | null
  error: string | null
  checked_at: string | null
}

export type MqttStatus = {
  enabled: true
  // broker: Buggregator is the broker itself. proxy: it passes all on to `upstream`.
  // none: neither, for the port is switched off or the address of the broker is wrong.
  way: 'proxy' | 'broker' | 'none'
  listening: boolean
  why_not: 'port_taken' | 'not_allowed' | 'bad_upstream' | 'upstream_is_buggregator' | 'off' | null
  address: { port: number | null }
  upstream: MqttUpstream | null
  // Buggregator as the broker asks for a login.
  password: boolean
  open_to_network: boolean
  clients: number
  online: number
  topics: number
  messages: number
  // Written down too slowly: passed on, not kept.
  dropped: number
  // How many are kept of one topic.
  max_messages: number
}
export type MqttStatusNotice = Pick<MqttStatus, 'upstream' | 'listening'>

export type MqttClient = {
  id: number
  name: string
  project: string
  version: string | null
  transport: 'tcp' | 'ws'
  login: string | null
  addresses: string[]
  // loop: three or more connections within a minute.
  state: 'online' | 'offline' | 'loop'
  since: string
  sent: number
  recv: number
  refused: number
  breaks: number
  links: number
  subs: number
  last_at: string
}

export type MqttWill = { topic: string; text: string; qos: number; retain: boolean }

export type MqttLink = {
  id: number
  address: string
  library: string | null
  keep_alive_s: number | null
  clean: boolean | null
  will: MqttWill | null
  ack_avg_ms: number | null
  last_ping_at: string | null
}

export type MqttSub = { filter: string; qos: number; granted: number | null; code: number | null }

export type MqttBreak = {
  at: string
  by: 'network' | 'broker'
  code: number | null
  // The words of the broker, or broker_refused, broker_timeout, broker_unknown_host.
  reason: string | null
  silent_ms: number
  will_sent: boolean
  // At most 5, of the last second, as they came.
  before: MqttPacket[]
}

export type MqttRefusal = { topic: string; code: number; count: number; last_at: string }

export type MqttClientDetail = {
  client: MqttClient
  link: MqttLink | null
  subs: MqttSub[]
  breaks: MqttBreak[]
  refusals: MqttRefusal[]
}

export type MqttAck = {
  // none: QoS 0. lost: the connection ended first.
  state: 'none' | 'waiting' | 'ok' | 'refused' | 'lost'
  by: 'broker' | 'app' | null
  ms: number | null
  code: number | null
}

// What a packet that is no message says.
export type MqttPacketNote = {
  version?: string
  keep_alive_s?: number
  clean?: boolean
  login?: string | null
  password?: boolean
  will?: MqttWill
  filters?: { filter: string; qos?: number }[]
  code?: number
  codes?: number[]
  by?: string
  reason?: string | null
  silent_ms?: number
  // What is wrong with its bytes.
  error?: string
}

export type MqttPacket = {
  id: number
  link_id: number
  at: string
  // up: from the app to the broker.
  dir: 'up' | 'down'
  // «closed» is no packet: the connection ended without a goodbye.
  type: string
  bad: boolean
  topic: string | null
  topic_id: number | null
  message_id: number | null
  // The first 500 characters.
  start: string | null
  kind: MqttContentKind | null
  size: number | null
  qos: number | null
  retain: boolean | null
  again: boolean | null
  ack: MqttAck | null
  // Who sent what the broker delivers.
  from: { client: string | null; client_id: number | null; by: 'link' | 'will' | 'unknown'; sure: boolean } | null
  note: MqttPacketNote | null
}

export type MqttPacketDetail = {
  packet: MqttPacket
  // 5.0 only.
  properties: Record<string, unknown> | null
  payload: { text: string | null; base64: string | null; size: number; truncated: boolean } | null
  // The first 512 of the packet.
  bytes: { hex: string; shown: number; size: number | null; hidden: string[] } | null
  listeners: { client: string; qos: number }[]
  listeners_online: number
}

export type MqttContentKind = 'json' | 'number' | 'word' | 'text' | 'bytes' | 'empty'

export type MqttTopic = {
  id: number
  name: string
  // Since the topic was first seen; not all of them are kept.
  count: number
  per_minute: number
  // The broker keeps a message for who subscribes later.
  retained: boolean
  qos: number
  // start: the first 120 characters, 500 in the answer about one topic.
  last: { id: number; at: string; start: string; kind: MqttContentKind; size: number; client: string | null }
}
export type MqttTopicList = { data: MqttTopic[]; meta: { total: number; more: boolean } }

type MqttSender = { client: string | null; client_id: number | null; by: 'link' | 'will' | 'unknown' }

export type MqttTopicDetail = {
  topic: MqttTopic
  // Of the kept messages, the busiest first.
  senders: (MqttSender & { count: number })[]
  // What a chart can show: «a.b» is a field in a field, «» the whole content.
  numbers: string[]
  // Not built yet.
  listeners: null
}

export type MqttMessage = {
  id: number
  topic: string
  topic_id: number
  at: string
  from: MqttSender & { sure: boolean }
  qos: number
  retain: boolean
  kind: MqttContentKind
  // Of the whole content; only the first 256 KiB are kept.
  size: number
  truncated: boolean
  text: string | null
  // When it is no text.
  base64: string | null
  heard: number
}

// [unix second, last, smallest, largest, word]
export type MqttPoint = [number, number, number, number, string | null]
export type MqttChartData = {
  from: string
  until: string
  step_s: number
  // step: there are words among the values.
  data: { mode: 'line' | 'step'; lines: { topic: string; points: MqttPoint[] }[] }[]
}

export type MqttTick = { clients: MqttClient[]; topics: MqttTopic[]; more: boolean }
