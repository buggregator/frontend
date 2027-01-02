import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, ref, type EffectScope } from 'vue'
import { ALL_EVENT_TYPES } from '../../constants'
import { KIND_PAGE, MAX_EVENTS_COUNT, MAX_KIND, useEventsStore, useSettingsStore } from '../../stores'
import { EventTypes, type EventId, type EventType, type PageEventTypes, type ServerEvent } from '../../types'
import type { KindAsk } from '../io/use-events-requests'
import { keepOpened } from './kind-load'
import { useClear } from './use-clear'
import { useEventsApi } from './use-events-api'
import { useKindList } from './use-kind-list'

type Event = ServerEvent<unknown>

// A server with the rules of GET /api/events/preview: favorites first, then the
// newest; `to` is inclusive.
let stored: Event[] = []
const find = ({ type, limit, to = Infinity }: Partial<KindAsk> & { limit: number }) =>
  stored
    .filter((e) => (!type || e.type === type) && e.timestamp <= to)
    .sort((a, b) => Number(b.is_pinned ?? 0) - Number(a.is_pinned ?? 0) || b.timestamp - a.timestamp)
    .slice(0, limit)
const server = {
  getEventsAll: vi.fn(async () => find({ limit: MAX_EVENTS_COUNT })),
  getEventsOfKind: vi.fn(async (ask: KindAsk) => ({ events: find(ask), limit: ask.limit })),
  getServerTime: vi.fn(async () => 1e9),
  deleteEventsByType: vi.fn(async () => ({ data: { code: 200 } })),
  deleteEventsList: vi.fn(async () => ({ data: { code: 200 } }))
}
vi.mock('../use-api-transport', () => ({ useApiTransport: () => server }))

const event = (type: string, timestamp: number, over: object = {}) =>
  ({ uuid: `${type}-${timestamp}`, type, project: 'default', timestamp, payload: {}, ...over }) as unknown as Event
const many = (type: string, count: number, from: number) =>
  Array.from({ length: count }, (_, i) => event(type, from + i))
const id = (type: string, timestamp: number) => `${type}-${timestamp}` as EventId

const settle = async () => {
  await flushPromises()
  await vi.dynamicImportSettled()
  await flushPromises()
}

let scope: EffectScope
const type = ref<PageEventTypes>(EventTypes.HttpDump)
const open = async () => {
  const list = scope.run(() => useKindList(() => type.value))!
  await useEventsApi().getAll()
  await settle()
  return list
}
const store = () => useEventsStore()

describe('useKindList', () => {
  it('a live event is no answer: nothing is known until the first list is in, and again for another project', async () => {
    type.value = EventTypes.RayDump
    const list = scope.run(() => useKindList(() => type.value))!
    expect(list.answer.value).toBe('loading')
    store().setListState('loading')
    store().addList([event('sms', 9000)])
    expect([list.items.value.length, list.answer.value]).toEqual([0, 'loading'])

    stored = [event('sms', 9000)]
    await useEventsApi().getAll()
    await settle()
    expect(list.answer.value).toBe('ready')
    // The same list asked for again: what was said stays true meanwhile.
    store().setListState('loading')
    expect(list.answer.value).toBe('ready')
    store().setActiveProjectKey('shop')
    expect(list.answer.value).toBe('loading')
    store().setListState('error', 'down')
    expect(list.answer.value).toBe('error')
  })

  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    setActivePinia(createPinia())
    vi.clearAllMocks()
    useSettingsStore().availableEvents = Object.values(EventTypes)
    store().setActiveProjectKey('default')
    scope = effectScope()
    type.value = EventTypes.HttpDump
    // The case of the item: 205 HTTP dumps, then 520 SMS.
    stored = [...many('http-dump', 205, 1000), ...many('sms', 520, 5000)]
  })
  afterEach(() => {
    scope.stop()
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('has every event of a quiet kind behind a busy one', async () => {
    const { items, hasOlder } = await open()
    expect(items.value).toHaveLength(205)
    expect(items.value[0].uuid).toBe('http-dump-1204')
    expect(hasOlder.value).toBe(false)
    // The stream is the newest of all, as before.
    expect(store().events).toHaveLength(MAX_EVENTS_COUNT)
    expect(store().events.every((e) => e.type === 'sms')).toBe(true)
  })

  it('is loading, not empty, until the server has answered for the kind', async () => {
    let answer = () => {}
    server.getEventsOfKind.mockImplementationOnce((ask) => new Promise((done) => (answer = () => done({ events: find(ask), limit: ask.limit }))))
    const { load, items } = await open()
    expect(load.value.state).toBe('loading')
    answer()
    await settle()
    expect(load.value.state).toBe('ready')
    expect(items.value).toHaveLength(205)
  })

  it('says that the list of the kind failed, the next load brings it', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    server.getEventsOfKind.mockRejectedValueOnce({ status: 500 })
    const { load, items } = await open()
    expect(load.value).toEqual({ state: 'error', error: 'The server answered 500.' })
    await useEventsApi().getAll()
    await settle()
    expect(load.value.state).toBe('ready')
    expect(items.value).toHaveLength(205)
  })

  it('asks nothing more when all that is stored is here', async () => {
    stored = [...many('http-dump', 20, 1000), ...many('sms', 30, 5000)]
    const { items, hasOlder } = await open()
    expect(server.getEventsOfKind).not.toHaveBeenCalled()
    expect(items.value).toHaveLength(20)
    expect(hasOlder.value).toBe(false)
  })

  it('a page of every kind asks for no kind', async () => {
    type.value = ALL_EVENT_TYPES
    const { items } = await open()
    expect(server.getEventsOfKind).not.toHaveBeenCalled()
    expect(items.value).toHaveLength(MAX_EVENTS_COUNT)
  })

  it('goes on with older ones to the last, none twice, none left out', async () => {
    stored = [...many('http-dump', 1300, 1000), ...many('sms', 520, 5000)]
    const { items, hasOlder, loadOlder } = await open()
    expect(items.value).toHaveLength(KIND_PAGE)
    while (hasOlder.value) await loadOlder()
    expect(items.value.map((e) => e.timestamp)).toEqual(many('http-dump', 1300, 1000).map((e) => e.timestamp).reverse())
    expect(store().events).toHaveLength(MAX_EVENTS_COUNT)
  })

  it('gets past more events of one moment, and favorites, than a page has', async () => {
    const moment = Array.from({ length: 700 }, (_, i) => event('http-dump', 900, { uuid: `same-${i}` }))
    const pinned = many('http-dump', 30, 100).map((e) => ({ ...e, is_pinned: true }))
    stored = [...pinned, ...many('http-dump', 50, 200), ...moment, ...many('http-dump', 300, 1000), ...many('sms', 520, 5000)]
    const { items, hasOlder, loadOlder } = await open()
    for (let i = 0; hasOlder.value && i < 10; i++) await loadOlder()
    expect(hasOlder.value).toBe(false)
    expect(new Set(items.value.map((e) => e.uuid)).size).toBe(1080)
    expect(items.value).toHaveLength(1080)
  })

  it('stops at its limit', async () => {
    stored = many('http-dump', MAX_KIND + 1200, 1000)
    const { items, hasOlder, loadOlder } = await open()
    for (let i = 0; i < 15; i++) await loadOlder()
    expect(items.value.length).toBeLessThanOrEqual(MAX_KIND)
    expect(items.value.length).toBeGreaterThan(MAX_KIND - 10)
    expect(hasOlder.value).toBe(true)
  })

  it('keeps an event that a busy kind pushes out of the newest of all, and holds the limit', async () => {
    stored = [...many('http-dump', 490, 1000), ...many('sms', 480, 5000)]
    const { items } = await open()
    store().addList(many('http-dump', 20, 6000))
    store().addList(many('sms', 520, 7000))
    expect(store().events.every((e) => e.type === 'sms')).toBe(true)
    expect(items.value).toHaveLength(KIND_PAGE)
    expect(items.value[0].uuid).toBe('http-dump-6019')
    expect(store().kind!.isWhole).toBe(false)
  })

  it('an update in place of an older one changes it where it stands', async () => {
    const { items } = await open()
    store().addList([event('http-dump', 1100, { payload: { now: true } })])
    expect(items.value).toHaveLength(205)
    expect(items.value.find((e) => e.uuid === 'http-dump-1100')?.payload).toEqual({ now: true })
  })

  it('another kind takes its place, the memory of the first is free', async () => {
    stored.push(...many('ray', 62, 500))
    const { items } = await open()
    type.value = EventTypes.RayDump
    await settle()
    expect(items.value).toHaveLength(62)
    expect(store().allEvents()).toHaveLength(MAX_EVENTS_COUNT + 62)
  })

  it('another filter or period is another list', async () => {
    const { items } = await open()
    store().period = '1h'
    stored = many('sms', 600, 5000)
    await useEventsApi().getAll()
    await settle()
    expect(items.value).toEqual([])
  })

  it('an answer for a kind that is no longer open changes nothing', async () => {
    let answer = () => {}
    server.getEventsOfKind.mockImplementationOnce((ask) => new Promise((done) => (answer = () => done({ events: find(ask), limit: ask.limit }))))
    const { items } = await open()
    type.value = EventTypes.Smtp
    await settle()
    answer()
    await settle()
    expect(items.value).toEqual([])
  })

  it('an event deleted while the list was asked for stays away', async () => {
    let answer = () => {}
    server.getEventsOfKind.mockImplementationOnce((ask) => new Promise((done) => (answer = () => done({ events: find(ask), limit: ask.limit }))))
    const { items } = await open()
    store().dropByIds([id('http-dump', 1100)])
    answer()
    await settle()
    expect(items.value).toHaveLength(204)
  })

  it('reads the list again as deep as it is, what the server lost goes', async () => {
    stored = [...many('http-dump', 1300, 1000), ...many('sms', 520, 5000)]
    const { items, loadOlder } = await open()
    await loadOlder()
    const before = items.value.length
    stored = stored.filter((e) => e.uuid !== 'http-dump-1400')
    await useEventsApi().getAll()
    await settle()
    expect(items.value.some((e) => e.uuid === 'http-dump-1400')).toBe(false)
    expect(items.value.length).toBeGreaterThanOrEqual(before - 1)
  })

  it('all that was here is deleted: the next ones come by themselves', async () => {
    stored = [...many('http-dump', 700, 1000), ...many('sms', 520, 5000)]
    const { items } = await open()
    const gone = new Set(items.value.map((e) => e.uuid))
    stored = stored.filter((e) => !gone.has(e.uuid))
    store().dropByIds([...gone])
    await settle()
    expect(items.value).toHaveLength(700 - gone.size)
  })

  describe('favorites, clear, delete', () => {
    beforeEach(() => vi.useFakeTimers())
    afterEach(() => vi.runAllTimersAsync())

    it('an old one made a favorite is among the favorites and stays in its place', async () => {
      const { items } = await open()
      store().addLockedIds(id('http-dump', 1100))
      expect(store().events.map((e) => e.uuid)).toContain('http-dump-1100')
      expect(store().events).toHaveLength(MAX_EVENTS_COUNT)
      expect(items.value.map((e) => e.uuid).indexOf(id('http-dump', 1100))).toBe(104)
      expect(items.value).toHaveLength(205)
    })

    it('«Clear» takes older ones too, «Undo» brings them back', async () => {
      const { items, hasOlder } = await open()
      store().addLockedIds(id('http-dump', 1100))
      stored = stored.map((e) => (e.uuid === 'http-dump-1100' ? { ...e, is_pinned: true } : e))
      useClear().clear(EventTypes.HttpDump, 'HTTP')
      expect(items.value.map((e) => e.uuid)).toEqual(['http-dump-1100'])
      await settle()
      // A list the server sends meanwhile still has them.
      store().applyListLoad(store().startListLoad(), find({ limit: 500 }))
      await settle()
      expect(items.value.map((e) => e.uuid)).toEqual(['http-dump-1100'])
      expect(hasOlder.value).toBe(false)

      store().undoClear(store().clears[0])
      expect(items.value).toHaveLength(205)
    })

    it('«Delete» of an older one and its «Undo»', async () => {
      const { items } = await open()
      const ids = items.value.map((e) => e.uuid)
      useClear().remove([id('http-dump', 1100)])
      expect(items.value).toHaveLength(204)
      store().undoClear(store().clears[0])
      expect(items.value.map((e) => e.uuid)).toEqual(ids)
    })
  })

  describe('pause', () => {
    it('older ones are shown, newer ones wait', async () => {
      type.value = ALL_EVENT_TYPES
      await open()
      store().pause()
      stored.push(event('http-dump', 9000))
      type.value = EventTypes.HttpDump
      await settle()
      const kept = new Set(store().keptIds)
      expect(kept.has(id('http-dump', 1204))).toBe(true)
      expect(kept.has(id('http-dump', 9000))).toBe(false)
    })
  })

  describe('the open event', () => {
    it('keeps its place among the newest of all when newer ones push it out', async () => {
      type.value = ALL_EVENT_TYPES
      await open()
      const opened = store().events.at(-1)!.uuid
      store().openedId = opened
      store().addList(many('sms', 40, 9000))
      expect(store().events).toHaveLength(MAX_EVENTS_COUNT)
      expect(store().events.at(-1)!.uuid).toBe(opened)
      // Also when the list is read again.
      stored.push(...many('sms', 40, 9000))
      await useEventsApi().getAll()
      expect(store().events.map((e) => e.uuid)).toContain(opened)
    })

    it('goes when the server no longer has it', async () => {
      type.value = ALL_EVENT_TYPES
      await open()
      const opened = store().events[3].uuid
      store().openedId = opened
      stored = stored.filter((e) => e.uuid !== opened)
      await useEventsApi().getAll()
      expect(store().events.map((e) => e.uuid)).not.toContain(opened)
    })

    it('opened by a link stands at the end of its list, and older ones still come in order', async () => {
      stored = [...many('http-dump', 1300, 1000), ...many('sms', 520, 5000)]
      const { items, hasOlder, loadOlder } = await open()
      store().openedId = id('http-dump', 1003)
      keepOpened(store(), event('http-dump', 1003))
      expect(items.value.at(-1)!.uuid).toBe('http-dump-1003')
      expect(store().olderIds.has(id('http-dump', 1003))).toBe(true)
      while (hasOlder.value) await loadOlder()
      expect(items.value).toHaveLength(1300)
    })

    it('is not put into a list of another kind', async () => {
      const { items } = await open()
      store().openedId = id('ray', 5)
      keepOpened(store(), event('ray', 5))
      expect(items.value).toHaveLength(205)
      expect(store().has(id('ray', 5))).toBe(false)
    })
  })

  it('what comes live is news, what was loaded as older is not', async () => {
    await open()
    store().addList([event('http-dump', 9999)])
    expect(store().olderIds.has(id('http-dump', 9999))).toBe(false)
    expect(store().olderIds.has(id('http-dump', 1100))).toBe(true)
  })

  it('names the type of the count in the menu by its whole list', async () => {
    await open()
    expect(store().eventsCounts(EventTypes.HttpDump as EventType)).toBe(205)
  })

  describe('nothing stored is left out', () => {
    const seen = async (items: { value: Event[] }, hasOlder: { value: boolean }, loadOlder: () => Promise<void>) => {
      for (let i = 0; hasOlder.value && i < 20; i++) await loadOlder()
      return new Set(items.value.map((e) => e.uuid)).size
    }
    it('an old favorite is no favorite any more', async () => {
      stored = [...many('http-dump', 1300, 1000), ...many('sms', 520, 5000)]
      stored[3] = { ...stored[3], is_pinned: true }
      const { items, hasOlder, loadOlder } = await open()
      store().removeLockedIds(id('http-dump', 1003))
      stored[3] = { ...stored[3], is_pinned: false }
      expect(await seen(items, hasOlder, loadOlder)).toBe(1300)
    })
    it('opened by a link, then K to another one', async () => {
      stored = [...many('http-dump', 1300, 1000), ...many('sms', 520, 5000)]
      const { items, hasOlder, loadOlder } = await open()
      store().openedId = id('http-dump', 1003)
      keepOpened(store(), event('http-dump', 1003))
      store().openedId = items.value.at(-2)!.uuid
      expect(await seen(items, hasOlder, loadOlder)).toBe(1300)
    })
    it('opened by a link in the stream, then the page of its kind and another event', async () => {
      stored = [...many('http-dump', 1300, 1000), ...many('sms', 520, 5000)]
      type.value = ALL_EVENT_TYPES
      const { items, hasOlder, loadOlder } = await open()
      store().openedId = id('http-dump', 1003)
      keepOpened(store(), event('http-dump', 1003))
      type.value = EventTypes.HttpDump
      await settle()
      store().openedId = items.value[0].uuid
      expect(await seen(items, hasOlder, loadOlder)).toBe(1300)
    })
    it('control, nothing out of turn', async () => {
      stored = [...many('http-dump', 1300, 1000), ...many('sms', 520, 5000)]
      const { items, hasOlder, loadOlder } = await open()
      expect(await seen(items, hasOlder, loadOlder)).toBe(1300)
    })
    it('project change while the kind is asked', async () => {
      const { items } = await open()
      store().setActiveProjectKey('other')
      stored = many('http-dump', 3, 9000).map((e) => ({ ...e, project: 'other' }))
      await useEventsApi().getAll()
      await settle()
      expect(items.value).toHaveLength(3)
    })
    it('older in flight, the list is read again, both answers land', async () => {
      stored = [...many('http-dump', 1300, 1000), ...many('sms', 520, 5000)]
      const { items, hasOlder, loadOlder } = await open()
      let answer = () => {}
      server.getEventsOfKind.mockImplementationOnce((ask) => new Promise((done) => (answer = () => done({ events: find(ask), limit: ask.limit }))))
      const older = loadOlder()
      await settle()
      await useEventsApi().getAll()
      await settle()
      answer()
      await older
      expect(await seen(items, hasOlder, loadOlder)).toBe(1300)
      expect(items.value.map((e) => e.timestamp)).toEqual(many('http-dump', 1300, 1000).map((e) => e.timestamp).reverse())
    })
    it('older in flight, Clear, Undo', async () => {
      stored = [...many('http-dump', 1300, 1000), ...many('sms', 520, 5000)]
      const { items, hasOlder, loadOlder } = await open()
      let answer = () => {}
      server.getEventsOfKind.mockImplementationOnce((ask) => new Promise((done) => (answer = () => done({ events: find(ask), limit: ask.limit }))))
      const older = loadOlder()
      await settle()
      const clear = store().beginClear(EventTypes.HttpDump)
      clear.until = 1e9
      answer()
      await older
      expect(items.value).toHaveLength(0)
      expect(hasOlder.value).toBe(false)
      store().undoClear(clear)
      await settle()
      expect(await seen(items, hasOlder, loadOlder)).toBe(1300)
    })
    it('older in flight, live burst evicts and an event of the reply is deleted', async () => {
      stored = [...many('http-dump', 1300, 1000), ...many('sms', 520, 5000)]
      const { items, hasOlder, loadOlder } = await open()
      let answer = () => {}
      server.getEventsOfKind.mockImplementationOnce((ask) => new Promise((done) => (answer = () => done({ events: find(ask), limit: ask.limit }))))
      const older = loadOlder()
      await settle()
      const live = many('http-dump', 700, 8000)
      stored.push(...live)
      store().addList(live)
      stored = stored.filter((e) => e.uuid !== 'http-dump-1500')
      store().dropByIds([id('http-dump', 1500)])
      answer()
      await older
      expect(await seen(items, hasOlder, loadOlder)).toBe(1999)
    })
    it.each([1, 2, 5])('%i live events of the kind while older ones are on their way', async (n) => {
      stored = [...many('http-dump', 1300, 1000), ...many('sms', 520, 5000)]
      const { items, hasOlder, loadOlder } = await open()
      let answer = () => {}
      server.getEventsOfKind.mockImplementationOnce((ask) => new Promise((done) => (answer = () => done({ events: find(ask), limit: ask.limit }))))
      const older = loadOlder()
      await settle()
      const live = many('http-dump', n, 8000)
      stored.push(...live)
      live.forEach((e) => store().addList([e]))
      answer()
      await older
      expect(await seen(items, hasOlder, loadOlder)).toBe(1300 + n)
    })
    it('Clear, 600 live ones, Undo', async () => {
      stored = [...many('http-dump', 1300, 1000), ...many('sms', 520, 5000)]
      const { items, hasOlder, loadOlder } = await open()
      const clear = store().beginClear(EventTypes.HttpDump)
      clear.until = 7999
      const live = many('http-dump', 1200, 8000)
      stored.push(...live)
      live.forEach((e) => store().addList([e]))
      store().undoClear(clear)
      await settle()
      expect(await seen(items, hasOlder, loadOlder)).toBe(2500)
    })
    it('Clear while the first list of the kind is on its way, Undo', async () => {
      stored = [...many('http-dump', 1300, 1000), ...many('sms', 495, 5000), ...many('http-dump', 5, 6000)]
      let answer = () => {}
      server.getEventsOfKind.mockImplementationOnce((ask) => new Promise((done) => (answer = () => done({ events: find(ask), limit: ask.limit }))))
      const { items, hasOlder, loadOlder } = await open()
      const clear = store().beginClear(EventTypes.HttpDump)
      clear.until = 1e9
      answer()
      await settle()
      expect(items.value).toHaveLength(0)
      store().undoClear(clear)
      await settle()
      expect(await seen(items, hasOlder, loadOlder)).toBe(1305)
    })
    it('a kind that never rests: one answer is enough, the limit holds again after it', async () => {
      stored = [...many('http-dump', 1300, 1000), ...many('sms', 520, 5000)]
      const { items, loadOlder } = await open()
      let answer = () => {}
      server.getEventsOfKind.mockImplementationOnce((ask) => new Promise((done) => (answer = () => done({ events: find(ask), limit: ask.limit }))))
      const older = loadOlder()
      await settle()
      many('http-dump', 50, 8000).forEach((e) => store().addList([e]))
      answer()
      await older
      const depth = items.value.length
      expect(depth).toBeGreaterThan(1000)
      many('http-dump', 50, 9000).forEach((e) => store().addList([e]))
      expect(items.value).toHaveLength(depth)
    })

    it.each([1000, 500])('one deleted, older ones loaded, «Undo», a server that gives %i at most', async (cap) => {
      stored = [...many('http-dump', 3300, 1000), ...many('sms', 520, 5000)]
      server.getEventsOfKind.mockImplementation(async (ask) => {
        const limit = Math.min(cap, ask.limit)
        return { events: find({ ...ask, limit }), limit }
      })
      const { items, hasOlder, loadOlder } = await open()
      const clear = store().beginDelete([items.value[3].uuid])
      for (let i = 0; i < 3; i++) await loadOlder()
      store().undoClear(clear)
      await settle()
      expect(await seen(items, hasOlder, loadOlder)).toBe(3300)
      server.getEventsOfKind.mockImplementation(async (ask) => ({ events: find(ask), limit: ask.limit }))
    })
    it('700 live events of the kind while its first list is on its way', async () => {
      stored = [...many('http-dump', 1300, 1000), ...many('sms', 520, 5000)]
      let answer = () => {}
      server.getEventsOfKind.mockImplementationOnce((ask) => {
        const events = find(ask)
        return new Promise((done) => (answer = () => done({ events, limit: ask.limit })))
      })
      const { items, hasOlder, loadOlder } = await open()
      const live = many('http-dump', 700, 8000)
      stored.push(...live)
      live.forEach((e) => store().addList([e]))
      answer()
      await settle()
      expect(await seen(items, hasOlder, loadOlder)).toBe(2000)
    })
  })
})
