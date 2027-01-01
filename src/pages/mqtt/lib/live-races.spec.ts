import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { effectScope, nextTick, ref } from 'vue'
import { mqttBrokerDown, mqttClient, mqttDetail, mqttPacket, mqttStatusMock } from '@/entities/mqtt/mocks'
import { asked, serveAt } from '@/shared/lib/testing'
import { useMqttClient } from './use-mqtt-client'
import { useMqttClients } from './use-mqtt-clients'
import { useMqttStatus } from './use-mqtt-status'
import { useMqttTalk } from './use-mqtt-talk'

// An answer is made when it is asked for, and may come much later: nothing that
// was learnt meanwhile is lost to it.
let answer: (path: string, url: URL) => unknown
let held: { path: string; open: () => void }[] = []
let isHolding = false
const release = async (n = 0) => {
  held.splice(n, 1)[0].open()
  await flushPromises()
}
beforeEach(() => {
  setActivePinia(createPinia())
  held = []
  isHolding = false
  serveAt('/api/mqtt/', async (path, url) => {
    const body = answer(path, url)
    if (isHolding) await new Promise<void>((open) => held.push({ path, open }))
    return body
  })
})
const scopes: ReturnType<typeof effectScope>[] = []
const run = <T>(fn: () => T) => {
  const scope = effectScope()
  scopes.push(scope)
  return scope.run(fn)!
}
afterEach(() => {
  scopes.splice(0).forEach((s) => s.stop())
  vi.unstubAllGlobals()
})
const at = (s: number) => `2027-01-01T11:20:${String(s).padStart(2, '0')}.000Z`
const page = (data: unknown[], next: string | number | null = null) => ({ data, meta: { next, has_more: next !== null } })
const a = mqttClient({ id: 1, name: 'a', sent: 1, last_at: at(1) })
const b = mqttClient({ id: 2, name: 'b', last_at: at(1) })

it('clients: a tick during a refresh is not undone by its answer', async () => {
  answer = () => page([a])
  const list = run(() => useMqttClients(ref(undefined)))
  await flushPromises()
  isHolding = true
  list.refresh()
  await flushPromises()
  list.put([{ ...a, sent: 7, last_at: at(7) }])
  await release()
  expect(list.clients.value[0].sent).toBe(7)
})
it('clients: one that came during the first load is there', async () => {
  let rows = [a]
  answer = () => page(rows)
  isHolding = true
  const list = run(() => useMqttClients(ref(undefined)))
  await flushPromises()
  rows = [b, a]
  list.put([b])
  await flushPromises()
  while (held.length) await release()
  expect(list.clients.value.map(({ name }) => name)).toEqual(['b', 'a'])
})
it('clients: the first answer lands after a newer one', async () => {
  let rows = [a]
  answer = () => page(rows)
  isHolding = true
  const list = run(() => useMqttClients(ref(undefined)))
  await flushPromises()
  rows = [b]
  list.refresh()
  await flushPromises()
  await release(1)
  await release(0)
  expect(list.clients.value.map(({ name }) => name)).toEqual(['b'])
})
it('clients: «Show more» beside a refresh keeps both answers; another project drops what was asked before', async () => {
  // A page of the server is full while there is more.
  const many = Array.from({ length: 100 }, (_, i) => mqttClient({ id: 100 + i, name: `c${i}` }))
  answer = (_, url) => (url.searchParams.get('before') ? page([b]) : page(many, 'cur'))
  const project = ref<string | undefined>()
  const list = run(() => useMqttClients(project))
  await flushPromises()
  isHolding = true
  list.refresh()
  await flushPromises()
  const more = list.loadMore()
  await flushPromises()
  await release(1)
  await more
  // The refresh did not know of it: it reads again, now with both.
  while (held.length) await release()
  expect(list.clients.value).toHaveLength(101)
  expect(list.clients.value.at(-1)?.name).toBe('b')
  expect(list.hasMore.value).toBe(false)

  list.refresh()
  await flushPromises()
  answer = () => page([])
  project.value = 'other'
  await flushPromises()
  await release(0)
  expect(list.clients.value).toEqual([])
  expect(list.state.value).toBe('loading')
  while (held.length) await release()
  expect(list.clients.value).toEqual([])
})

it('clients: a clearing during «Show more» brings nobody back', async () => {
  const many = Array.from({ length: 100 }, (_, i) => mqttClient({ id: 100 + i, name: `c${i}` }))
  answer = (_, url) => (url.searchParams.get('before') ? page([b]) : page(many, 'cur'))
  const list = run(() => useMqttClients(ref(undefined)))
  await flushPromises()
  isHolding = true
  const more = list.loadMore()
  await flushPromises()
  answer = () => page([a])
  list.refresh()
  await flushPromises()
  await release(1)
  await release(0)
  await more
  while (held.length) await release()
  expect(list.clients.value.map(({ name }) => name)).toEqual(['a'])
})

it('clients: the answer for the project before comes first: not a row of it is shown', async () => {
  answer = (_, url) => page([url.searchParams.get('project') === 'other' ? b : a])
  const project = ref<string | undefined>()
  isHolding = true
  const list = run(() => useMqttClients(project))
  await flushPromises()
  project.value = 'other'
  await flushPromises()
  await release(0)
  expect(list.clients.value).toEqual([])
  expect(list.state.value).toBe('loading')
  await release(0)
  expect(list.clients.value.map(({ name }) => name)).toEqual(['b'])
})

it('the open client: a tick during its reading is not undone', async () => {
  answer = () => mqttDetail(a)
  isHolding = true
  const open = run(() => useMqttClient(ref('1'), () => {}))
  await flushPromises()
  open.put([{ ...a, sent: 7, last_at: at(7) }])
  await release()
  expect(open.detail.value?.client.sent).toBe(7)
})
it('the open client: an end that no tick told of is seen by the next reading, though `last_at` is the same', async () => {
  answer = () => mqttDetail(a)
  const open = run(() => useMqttClient(ref('1'), () => {}))
  await flushPromises()
  open.put([a])
  await flushPromises()
  answer = () => mqttDetail({ ...a, state: 'offline', breaks: 1 })
  await open.refresh()
  expect(open.detail.value?.client).toMatchObject({ state: 'offline', breaks: 1 })
})
it('the open client: a tick of its end during a reading is not undone, though `last_at` is the same', async () => {
  answer = () => mqttDetail(a)
  isHolding = true
  const open = run(() => useMqttClient(ref('1'), () => {}))
  await flushPromises()
  open.put([{ ...a, state: 'offline', breaks: 1 }])
  await release()
  expect(open.detail.value?.client.state).toBe('offline')
})
it('cleared: a connected client is found again by its name, and stays on screen', async () => {
  const again = { ...a, id: 31, sent: 0 }
  answer = (path) => (path === 'clients/1' ? mqttDetail(a) : null)
  const id = ref('1')
  const seen: (string | undefined)[] = []
  const open = run(() => useMqttClient(id, (now) => (id.value = now)))
  await flushPromises()
  // «a» is also a part of other names.
  answer = (path) => (path === 'clients' ? page([mqttClient({ id: 30, name: 'ab' }), again]) : path === 'clients/31' ? mqttDetail(again) : null)
  open.refresh()
  for (let i = 0; i < 6; i++) {
    await nextTick()
    seen.push(open.detail.value?.client.name)
  }
  await flushPromises()
  expect(id.value).toBe('31')
  expect(open.detail.value?.client.id).toBe(31)
  expect(seen).not.toContain(undefined)
  expect(asked).toContain('GET clients?q=a&project=default&limit=500')
})
it('cleared: one that is not connected is gone', async () => {
  answer = () => mqttDetail(a)
  const open = run(() => useMqttClient(ref('1'), () => {}))
  await flushPromises()
  answer = (path) => (path === 'clients' ? page([]) : null)
  await open.refresh()
  expect(open.isDeleted.value).toBe(true)
})

const p = (id: number, patch = {}) => mqttPacket({ id, ...patch })
const ids = (talk: ReturnType<typeof useMqttTalk>) => talk.packets.value.map(({ id }) => id)

it('the talk: an older answer does not land over a newer one', async () => {
  let rows = [p(1)]
  answer = () => page(rows)
  isHolding = true
  const talk = run(() => useMqttTalk(ref(1), 0))
  await flushPromises()
  rows = [p(2), p(1)]
  talk.refresh()
  await flushPromises()
  await release(1)
  await release(0)
  expect(ids(talk)).toEqual([2, 1])
})
it('the talk: an answer for another client or filter is dropped', async () => {
  answer = (path) => page([p(path.startsWith('clients/1/') ? 1 : 2)])
  const client = ref<number | null>(1)
  const talk = run(() => useMqttTalk(client, 0))
  await flushPromises()
  isHolding = true
  talk.refresh()
  await flushPromises()
  client.value = 2
  await flushPromises()
  // Nothing of the one before under the name of the next.
  expect(ids(talk)).toEqual([])
  await release(1)
  await release(0)
  expect(ids(talk)).toEqual([2])

  answer = (_, url) => page([p(url.searchParams.get('show') === 'bad' ? 4 : 5)])
  talk.refresh()
  await flushPromises()
  talk.show.value = 'bad'
  await flushPromises()
  await release(1)
  await release(0)
  expect(ids(talk)).toEqual([4])
})
it('the talk: the answer for the client before comes first: not a row of it is shown', async () => {
  answer = (path) => page([p(path.startsWith('clients/1/') ? 1 : 2)])
  const client = ref<number | null>(1)
  isHolding = true
  const talk = run(() => useMqttTalk(client, 0))
  await flushPromises()
  client.value = 2
  await flushPromises()
  await release(0)
  expect(ids(talk)).toEqual([])
  expect(talk.state.value).toBe('loading')
  await release(0)
  expect(ids(talk)).toEqual([2])
})
it('the talk: «Show older» while newer ones come, and when they push the end away', async () => {
  let newest = page([p(5), p(4)], 4)
  answer = (_, url) => {
    const before = Number(url.searchParams.get('before'))
    return before ? page([p(before - 1), p(before - 2)], before - 2) : newest
  }
  const talk = run(() => useMqttTalk(ref(1), 0))
  await flushPromises()
  isHolding = true
  let more = talk.loadMore()
  await flushPromises()
  newest = page([p(6), p(5)], 5)
  talk.refresh()
  await flushPromises()
  await release(1)
  await release(0)
  await more
  expect(ids(talk)).toEqual([6, 5, 4, 3, 2])

  more = talk.loadMore()
  await flushPromises()
  newest = page([p(99), p(98)], 98)
  talk.refresh()
  await flushPromises()
  await release(1)
  await release(0)
  await release(0)
  await more
  expect(ids(talk)).toEqual([99, 98, 97, 96])
})
it('the talk: an answer of the broker that comes later is seen', async () => {
  const waiting = p(1, { ack: { state: 'waiting', by: null, ms: null, code: null } })
  answer = () => page([waiting])
  const talk = run(() => useMqttTalk(ref(1), 0))
  await flushPromises()
  answer = () => page([p(1)])
  await talk.refresh()
  expect(talk.packets.value[0].ack?.state).toBe('ok')
})

it('the broker: what comes live during a reading is newer than its answer', async () => {
  answer = () => mqttStatusMock
  isHolding = true
  const broker = run(() => useMqttStatus())
  await flushPromises()
  broker.put(mqttBrokerDown)
  await release()
  expect(broker.status.value?.upstream?.state).toBe('refused')
  expect(broker.status.value?.topics).toBe(17)
})
