import { expect, it } from 'vitest'
import { mqttClient, mqttPacket } from '../mocks'
import { putClients } from './put-clients'
import { countToRefresh, putNewest } from './put-packets'

const at = (s: number) => `2027-01-01T11:20:${String(s).padStart(2, '0')}.000Z`
const names = (list: { name: string }[]) => list.map(({ name }) => name)
const a = mqttClient({ id: 1, name: 'a', last_at: at(1) })
const b = mqttClient({ id: 2, name: 'b', last_at: at(1) })

it('a client keeps its place; one in trouble goes to the top, a new one under those', () => {
  expect(putClients([a, b], [{ ...b, sent: 500, last_at: at(9) }])).toEqual([a, { ...b, sent: 500, last_at: at(9) }])
  const bad = { ...b, refused: 1, last_at: at(9) }
  expect(names(putClients([a, b], [bad]))).toEqual(['b', 'a'])
  expect(names(putClients([bad, a], [mqttClient({ id: 3, name: 'c' })]))).toEqual(['b', 'c', 'a'])
})
it('an older record does not take the place of a newer one; of one moment the later told wins', () => {
  const now = { ...a, sent: 9, last_at: at(9) }
  expect(putClients([now], [a])).toEqual([now])
  expect(putClients([now], [{ ...now, state: 'offline' }])[0].state).toBe('offline')
})

const p = (...ids: number[]) => ids.map((id) => mqttPacket({ id }))
const ids = (talk: { packets: { id: number }[] }) => talk.packets.map(({ id }) => id)

it('the newest part goes on top, the older one and its end stay', () => {
  const talk = putNewest({ packets: p(5, 4, 3, 2), next: '2' }, { packets: p(7, 6, 5, 4), next: '4' })
  expect(ids(talk)).toEqual([7, 6, 5, 4, 3, 2])
  expect(talk.next).toBe('2')
})
it('no hole: when the parts do not meet, the older one goes', () => {
  expect(putNewest({ packets: p(3, 2), next: '2' }, { packets: p(9, 8), next: '8' })).toEqual({ packets: p(9, 8), next: '8' })
})
it('an answer with everything is everything', () => {
  expect(ids(putNewest({ packets: p(3, 2, 1), next: '' }, { packets: p(3), next: '' }))).toEqual([3])
  expect(ids(putNewest({ packets: p(3), next: '' }, { packets: [], next: '' }))).toEqual([])
})
it('does not grow without an end: what is cut off can be asked for again', () => {
  const talk = putNewest({ packets: p(4, 3, 2), next: '' }, { packets: p(5, 4), next: '4' }, 3)
  expect(talk).toEqual({ packets: p(5, 4, 3), next: '3' })
})
it('a message that waits for its answer is read again, however far down', () => {
  const waiting = mqttPacket({ id: 1, ack: { state: 'waiting', by: null, ms: null, code: null } })
  expect(countToRefresh(p(3, 2), 60, 500)).toBe(60)
  expect(countToRefresh([...p(3, 2), waiting], 60, 500)).toBe(63)
  expect(countToRefresh([...p(3, 2), waiting], 60, 62)).toBe(62)
})
