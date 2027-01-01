import type { MqttClient } from '../types'

/** Of two records of one client the one that knows more; of equal ones the second. */
export const fresher = (a: MqttClient, b: MqttClient) => (Date.parse(a.last_at) > Date.parse(b.last_at) ? a : b)

const isBad = ({ refused, breaks }: MqttClient) => refused > 0 || breaks > 0

/**
 * The list with clients that came live. Who is there keeps its place, so that no
 * row moves away under the finger; who gets into trouble, or is new, goes to the top of its part.
 */
export const putClients = (list: MqttClient[], came: MqttClient[]): MqttClient[] =>
  came.reduce((all, client) => {
    const known = all.find(({ id }) => id === client.id)
    const next = known ? fresher(known, client) : client
    if (known && isBad(known) === isBad(next)) return all.map((c) => (c === known ? next : c))
    const rest = all.filter(({ id }) => id !== client.id)
    const place = isBad(next) ? 0 : rest.filter(isBad).length
    return [...rest.slice(0, place), next, ...rest.slice(place)]
  }, list)
