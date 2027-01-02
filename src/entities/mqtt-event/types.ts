// The event `mqtt` of the feed: one card per client, updated in place (server #15108).
// No contents of messages.
type Problem = {
  // broke: the connection ended without a goodbye. faulty: a packet that cannot be read.
  kind: 'refused' | 'broke' | 'faulty'
  // The packet: PUBLISH, CONNACK…
  type: string
  topic: string | null
  code: number | null
  // broker, app, network; buggregator: it had no broker to ask.
  by: string | null
  // The words of the broker, or broker_refused, broker_timeout, broker_unknown_host.
  reason: string | null
  at: string
}
export type MqttPayload = {
  client_id: number
  name: string
  state: 'online' | 'offline'
  bad: boolean
  // null also when what went wrong is not kept any more.
  problem: Problem | null
  version: string | null
  addresses: string[]
  since: string
  sent: number
  recv: number
  refused: number
  breaks: number
  links: number
  subs: number
  last_at: string
}
