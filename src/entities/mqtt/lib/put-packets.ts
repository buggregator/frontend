import type { MqttPacket } from '../types'

export type Talk = { packets: MqttPacket[]; next: string }

/**
 * The talk after its newest part was read again. What is older stays as it is;
 * when so much came that the two parts do not meet, the older one goes: a hole
 * would look like silence.
 */
export const putNewest = (talk: Talk, newest: Talk, most = Infinity): Talk => {
  const oldest = newest.packets.at(-1)
  const isAll = !oldest || !newest.next
  const meets = !isAll && talk.packets.some(({ id }) => id >= oldest.id)
  if (!meets) return newest
  const older = talk.packets.filter(({ id }) => id < oldest.id)
  const packets = [...newest.packets, ...older]
  // The cursor of a page is the id of its last packet.
  if (packets.length > most) return { packets: packets.slice(0, most), next: String(packets[most - 1].id) }
  return { packets, next: older.length ? talk.next : newest.next }
}

/** How many of the newest to read, so that every message that waits for its answer is among them. */
export const countToRefresh = (packets: MqttPacket[], page: number, most: number) => {
  const waiting = packets.map(({ ack }) => ack?.state).lastIndexOf('waiting')
  return Math.min(most, waiting + 1 + page)
}
