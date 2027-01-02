import type { MqttPacket } from '../types'
import type { MqttPage } from './mqtt-api'

/**
 * A list with the newest on top after its newest part was read again. What is older stays as it is;
 * when so much came that the two parts do not meet, the older one goes: a hole
 * would look like silence.
 */
export const putNewest = <T extends { id: number }>(list: MqttPage<T>, newest: MqttPage<T>, most = Infinity): MqttPage<T> => {
  const oldest = newest.data.at(-1)
  const isAll = !oldest || !newest.next
  const meets = !isAll && list.data.some(({ id }) => id >= oldest.id)
  if (!meets) return newest
  const older = list.data.filter(({ id }) => id < oldest.id)
  return cutTo({ data: [...newest.data, ...older], next: older.length ? list.next : newest.next }, most)
}

/** The cursor of a page is the id of its last row. */
export const cutTo = <T extends { id: number }>(list: MqttPage<T>, most: number): MqttPage<T> =>
  list.data.length > most ? { data: list.data.slice(0, most), next: String(list.data[most - 1].id) } : list

/** How many of the newest to read, so that every message that waits for its answer is among them. */
export const countToRefresh = (packets: MqttPacket[], page: number, most: number) => {
  const waiting = packets.map(({ ack }) => ack?.state).lastIndexOf('waiting')
  return Math.min(most, waiting + 1 + page)
}
