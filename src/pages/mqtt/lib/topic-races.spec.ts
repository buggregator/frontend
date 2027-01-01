import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { effectScope, ref } from 'vue'
import { mqttMessage, mqttTopic } from '@/entities/mqtt/mocks'
import { asked, json, serveAt } from '@/shared/lib/testing'
import { useEventsStore } from '@/shared/stores'
import { useMqttTopics } from './use-mqtt-topics'
import { useTopicHistory } from './use-topic-history'

// An answer is made when it is asked for, and may come much later: nothing that
// was learnt meanwhile is lost to it.
let answer: (path: string, url: URL) => unknown
let held: (() => void)[] = []
let isHolding = false
const release = async (n = 0) => {
  held.splice(n, 1)[0]()
  await flushPromises()
}
const scopes: ReturnType<typeof effectScope>[] = []
const run = <T>(fn: () => T) => {
  const scope = effectScope()
  scopes.push(scope)
  return scope.run(fn)!
}
// A refresh of the topics waits for a part of the time the last one took.
const wait = async () => {
  await vi.advanceTimersByTimeAsync(5000)
  await flushPromises()
}
beforeEach(() => {
  setActivePinia(createPinia())
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  held = []
  isHolding = false
  serveAt('/api/mqtt/', async (path, url) => {
    const body = answer(path, url)
    if (isHolding) await new Promise<void>((open) => held.push(open))
    return body
  })
})
afterEach(() => {
  vi.restoreAllMocks()
  scopes.splice(0).forEach((s) => s.stop())
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const list = (...data: unknown[]) => ({ data, meta: { total: data.length, more: false } })
const a = mqttTopic({ id: 1, name: 'a', count: 5 })
const b = mqttTopic({ id: 2, name: 'b', count: 5 })
const topicsOf = (project = ref<string | undefined>()) => run(() => useMqttTopics(project, 0))
const counts = (of: ReturnType<typeof topicsOf>) => of.topics.value.map(({ name, count }) => `${name} ${count}`)

it('topics: a tick during a reading is not undone by its answer', async () => {
  answer = () => list(a)
  const topics = topicsOf()
  await flushPromises()
  isHolding = true
  topics.refresh()
  await wait()
  topics.put([{ ...a, count: 9 }])
  await release()
  expect(counts(topics)).toEqual(['a 9'])
})
it('topics: one that is new during a reading is not lost to its answer, the first reading too', async () => {
  answer = () => list(a)
  isHolding = true
  const topics = topicsOf()
  await flushPromises()
  topics.put([b])
  await release()
  expect(counts(topics)).toEqual(['a 5', 'b 5'])
  topics.refresh()
  await wait()
  topics.put([{ ...b, id: 3, name: 'c' }])
  await release()
  expect(counts(topics)).toEqual(['a 5', 'c 5'])
})
it('topics: one that is new while a search is read: the server is asked again', async () => {
  answer = () => list(a)
  const topics = topicsOf()
  await flushPromises()
  isHolding = true
  topics.search.value = 'a'
  await wait()
  topics.put([b])
  await release()
  isHolding = false
  asked.length = 0
  await wait()
  expect(counts(topics)).toEqual(['a 5'])
  expect(asked).toEqual(['GET topics?q=a&limit=10000'])
})
it.each(['planned', 'on its way'])('topics: a refresh %s when the pause begins waits for its end', async (when) => {
  let rows = [a]
  answer = () => list(...rows)
  const topics = topicsOf()
  await flushPromises()
  rows = [a, b]
  isHolding = true
  topics.refresh()
  if (when === 'on its way') await wait()
  useEventsStore().pause()
  await wait()
  if (held.length) await release()
  isHolding = false
  expect(counts(topics)).toEqual(['a 5'])
  useEventsStore().resume()
  await wait()
  expect(counts(topics)).toEqual(['a 5', 'b 5'])
})
it('topics: a reading that took long does not hold the next one up for minutes', async () => {
  answer = () => list(a)
  let clock = 0
  vi.spyOn(performance, 'now').mockImplementation(() => (clock += 30_000))
  const topics = topicsOf()
  await flushPromises()
  asked.length = 0
  topics.refresh()
  await vi.advanceTimersByTimeAsync(10_000)
  expect(asked).toHaveLength(1)
})
it('topics: what was searched for before does not land over what is searched for now', async () => {
  answer = (_, url) => (url.searchParams.get('q') === 'a' ? list(a) : list(b))
  isHolding = true
  const topics = topicsOf()
  topics.search.value = 'a'
  await wait()
  topics.search.value = 'b'
  await wait()
  await release(2)
  await release(1)
  await release(0)
  expect(counts(topics)).toEqual(['b 5'])
  expect(topics.shownQ.value).toBe('b')
})
it('topics: another project drops what was asked before', async () => {
  let rows = [a]
  answer = () => list(...rows)
  const project = ref<string | undefined>('one')
  isHolding = true
  const topics = topicsOf(project)
  await flushPromises()
  rows = [b]
  project.value = 'two'
  await flushPromises()
  await release(1)
  await release(0)
  expect(counts(topics)).toEqual(['b 5'])
})
it('topics: in a search a new topic is not put in, the server is asked', async () => {
  answer = () => list(a)
  const topics = topicsOf()
  topics.search.value = 'a'
  await wait()
  asked.length = 0
  topics.put([b])
  expect(counts(topics)).toEqual(['a 5'])
  await wait()
  expect(asked).toEqual(['GET topics?q=a&limit=10000'])
})
it('topics: a failed refresh leaves what is there; a failed load says so', async () => {
  let isBroken = false
  answer = () => (isBroken ? json({ message: 'busy' }, 500) : list(a))
  const topics = topicsOf()
  await flushPromises()
  isBroken = true
  topics.refresh()
  await wait()
  expect([topics.state.value, ...counts(topics)]).toEqual(['ready', 'a 5'])
  await topics.load()
  expect([topics.state.value, topics.error.value]).toEqual(['error', 'busy'])
})

const messages = (...ids: number[]) => ids.map((id) => mqttMessage({ id }))
const page = (ids: number[], next: number | null = null) => ({ data: messages(...ids), meta: { next, has_more: next !== null } })
const historyOf = (id = ref<number | null>(1)) => run(() => useTopicHistory(id, ref('')))
const ids = (of: ReturnType<typeof historyOf>) => of.rows.value.map(({ id }) => id)

it('history: what is newer goes on top, and comes once', async () => {
  answer = (_, url) => (url.searchParams.get('after') ? page([5, 4, 3]) : page([3, 2], 2))
  const history = historyOf()
  await flushPromises()
  await Promise.all([history.refresh(), history.refresh()])
  await flushPromises()
  expect(ids(history)).toEqual([5, 4, 3, 2])
  expect(history.hasMore.value).toBe(true)
})
it('history: so much came that the parts do not meet: the newest, and no hole', async () => {
  let first = page([3, 2], 2)
  answer = (_, url) => (url.searchParams.get('after') ? page([103], 103) : first)
  const history = historyOf()
  await flushPromises()
  first = page([900, 899], 899)
  await history.refresh()
  expect(ids(history)).toEqual([900, 899])
})
it('history: «Show older» beside a refresh keeps both', async () => {
  answer = (_, url) => (url.searchParams.get('after') ? page([4]) : url.searchParams.get('before') ? page([1]) : page([3, 2], 2))
  const history = historyOf()
  await flushPromises()
  isHolding = true
  history.loadMore()
  history.refresh()
  await flushPromises()
  await release(1)
  await release(0)
  expect(ids(history)).toEqual([4, 3, 2, 1])
  expect(history.hasMore.value).toBe(false)
})
it('history: an answer for the topic before is not shown', async () => {
  answer = (path) => (path === 'topics/1/messages' ? page([3]) : page([7]))
  const id = ref<number | null>(1)
  isHolding = true
  const history = historyOf(id)
  await flushPromises()
  id.value = 2
  await flushPromises()
  await release(1)
  await release(0)
  expect(ids(history)).toEqual([7])
})
