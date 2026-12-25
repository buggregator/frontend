import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { PAGE_TYPES } from '../../constants'
import { EventTypes, type ServerEvent } from '../../types'
import { useSettingsStore } from '../settings'
import { ALL_PROJECTS, useEventsStore } from './events-store'

const event = (uuid: string, type: string, extra: Record<string, unknown> = {}) =>
  ({ uuid, type, project: 'default', timestamp: 1, payload: {}, ...extra }) as unknown as ServerEvent<unknown>

const ids = (events: ServerEvent<unknown>[]) => events.map(({ uuid }) => uuid)

describe('eventsStore', () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    setActivePinia(createPinia())
    useSettingsStore().availableEvents = Object.values(EventTypes)
  })

  // frontend#415: a sticky event is pinned and must not fall off the feed.
  it('drops the oldest unpinned event past 500, keeping a pinned one', () => {
    const store = useEventsStore()
    store.addList([event('old-pinned', 'smtp'), event('old', 'smtp')])
    store.addLockedIds('old-pinned')
    store.addList(Array.from({ length: 498 }, (_, i) => event(`n${i}`, 'smtp')))
    expect(store.events).toHaveLength(500)

    store.addList([event('new', 'smtp')])

    expect(store.events).toHaveLength(500)
    expect(ids(store.events)).toContain('old-pinned')
    expect(ids(store.events)).not.toContain('old')
  })

  // frontend#416: the server updates an event in place (same uuid, new payload).
  it('replaces an event with the same uuid in place, keeping its spot and the count', () => {
    const store = useEventsStore()
    store.addList([event('a', 'monolog', { replace_key: 'health', payload: { n: 1 } }), event('b', 'monolog')])

    store.addList([event('a', 'monolog', { replace_key: 'health', payload: { n: 2 }, timestamp: 9 })])

    expect(ids(store.events)).toEqual(['b', 'a'])
    expect(store.events[1].payload).toEqual({ n: 2 })
    expect(store.eventsCounts(EventTypes.Monolog)).toBe(2)
    expect(store.replaceKeys).toEqual({ a: 'health' })
  })

  // #11898: one pause for the whole app.
  describe('pause', () => {
    const paused = (...events: ReturnType<typeof event>[]) => {
      const store = useEventsStore()
      store.applyListLoad(store.startListLoad(), events)
      store.pause()
      return store
    }

    it('keeps what is on screen and counts what comes, whatever its type', () => {
      const store = paused(event('a', 'smtp'))
      store.addList([event('b', 'smtp'), event('c', 'sentry')])
      expect(store.keptIds).toEqual(['a'])
      expect(store.newWhilePaused).toBe(2)

      store.togglePause()
      expect(store.isPaused).toBe(false)
      expect(store.newWhilePaused).toBe(0)
    })

    it('pauses an empty list too', () => {
      const store = paused()
      expect(store.isPaused).toBe(true)
      store.addList([event('a', 'smtp')])
      expect(store.newWhilePaused).toBe(1)
    })

    it('counts rows stored without an event, of the project on screen only, and only while paused', () => {
      const store = useEventsStore()
      store.setActiveProjectKey('shop')
      store.noteStored('shop')
      store.pause()
      store.noteStored('shop')
      store.noteStored('other')
      expect(store.newWhilePaused).toBe(1)
    })

    it('ends on Clear, of everything and of one type, also when pinned events stay', () => {
      const store = paused(event('a', 'smtp'), event('b', 'smtp'))
      store.addLockedIds('a')
      store.removeAll()
      expect(ids(store.events)).toEqual(['a'])
      expect(store.isPaused).toBe(false)

      store.pause()
      store.removeByType(EventTypes.Smtp)
      expect(store.isPaused).toBe(false)
    })

    it('begun before the list is in: keeps the list that comes, hides nothing', () => {
      const store = useEventsStore()
      const first = store.startListLoad()
      store.pause()
      store.applyListLoad(first, [event('a', 'smtp'), event('b', 'smtp')])
      expect(store.keptIds).toEqual(['a', 'b'])
      expect(store.newWhilePaused).toBe(0)

      store.resume()
      store.setActiveProjectKey('other')
      const second = store.startListLoad()
      store.pause()
      store.applyListLoad(second, [event('c', 'smtp')])
      expect(store.keptIds).toEqual(['c'])
      expect(store.newWhilePaused).toBe(0)
    })

    it('a deleted event does not end it', () => {
      const store = paused(event('a', 'smtp'))
      store.removeByIds(['a'])
      expect(store.isPaused).toBe(true)
    })

    it('another period loads the list again, keeps that one and counts from 0', () => {
      const store = paused(event('a', 'smtp'))
      store.addList([event('b', 'smtp')])
      store.setPeriod('1h')
      store.applyListLoad(store.startListLoad(), [event('b', 'smtp'), event('c', 'smtp')])
      expect(store.isPaused).toBe(true)
      expect(store.keptIds).toEqual(['b', 'c'])
      expect(store.newWhilePaused).toBe(0)
    })

    it('the same list after a reconnect stays as it was; what came is counted', () => {
      const store = paused(event('a', 'smtp'))
      store.applyListLoad(store.startListLoad(), [event('b', 'smtp'), event('a', 'smtp')])
      expect(store.keptIds).toEqual(['a'])
      expect(store.newWhilePaused).toBe(1)
    })
  })

  describe('dropByIds', () => {
    it('removes events the server deleted, even pinned ones', () => {
      const store = useEventsStore()
      store.addList([event('a', 'smtp'), event('b', 'smtp')])
      store.addLockedIds('a')

      store.dropByIds(['a'])

      expect(ids(store.events)).toEqual(['b'])
      expect(store.lockedIds).toEqual([])
    })
  })

  describe('dropCleared', () => {
    const setup = () => {
      const store = useEventsStore()
      store.addList([
        { ...event('old', 'smtp'), project: 'p1', timestamp: 10 },
        { ...event('pinned', 'smtp'), project: 'p1', timestamp: 10 },
        { ...event('error', 'sentry'), project: 'p1', timestamp: 10 },
        { ...event('other', 'smtp'), project: 'p2', timestamp: 10 },
        { ...event('new', 'smtp'), project: 'p1', timestamp: 30 }
      ])
      store.addLockedIds('pinned')
      return { store, left: () => ids(store.events).sort() }
    }

    it('by names: the server names what it deleted, a pin made here since does not keep it', () => {
      const { store, left } = setup()
      store.dropCleared('p1', { until: 20, uuids: [], keep_pinned: true })
      expect(left()).toEqual(['error', 'new', 'old', 'other', 'pinned'])
      store.dropCleared('p1', { until: 20, uuids: ['old', 'pinned'], keep_pinned: true })
      expect(left()).toEqual(['error', 'new', 'other'])
      expect(store.lockedIds).toEqual([])
    })

    it('by time: of its project and type only', () => {
      const { store, left } = setup()
      store.dropCleared('p1', { until: 20, type: 'smtp', keep_pinned: true })
      expect(left()).toEqual(['error', 'new', 'other', 'pinned'])
      store.dropCleared('p1', { until: 20 })
      expect(left()).toEqual(['new', 'other'])
      expect(store.lockedIds).toEqual([])
    })

    it('says so about an event that is not in the list: it may be open', () => {
      const { store } = setup()
      const names: unknown[] = []
      store.$onAction(({ name, args }) => name === 'removeByIds' && names.push(args[0]))
      store.dropCleared('p1', { until: 20, uuids: ['far'], keep_pinned: true })
      expect(names).toEqual([['far']])
    })
  })

  // Review of #308: a list reply was applied whole, whatever its age.
  describe('list loads', () => {
    it('applies the latest reply and ignores an older one', () => {
      const store = useEventsStore()
      store.setActiveProjectKey('p1')
      const old = store.startListLoad()
      const latest = store.startListLoad()

      expect(store.applyListLoad(latest, [event('new', 'smtp')])).toBe(true)
      expect(store.applyListLoad(old, [event('old', 'smtp')])).toBe(false)
      expect(ids(store.events)).toEqual(['new'])
    })

    it('ignores a reply for a project or period left meanwhile', () => {
      const store = useEventsStore()
      store.setActiveProjectKey('p1')
      const load = store.startListLoad()
      store.setActiveProjectKey('p2')

      expect(store.applyListLoad(load, [event('a', 'smtp')])).toBe(false)

      const second = store.startListLoad()
      store.setPeriod('1h')
      expect(store.applyListLoad(second, [event('a', 'smtp')])).toBe(false)
      expect(store.events).toEqual([])
    })

    it('keeps an event that arrived live while the request ran', () => {
      const store = useEventsStore()
      store.setActiveProjectKey('p1')
      const load = store.startListLoad()
      store.addList([event('live', 'smtp')])

      store.applyListLoad(load, [event('a', 'smtp')])

      expect(ids(store.events)).toEqual(['live', 'a'])
    })

    it('keeps a delete and a pin made while the request ran', () => {
      const store = useEventsStore()
      store.setActiveProjectKey('p1')
      store.addList([event('a', 'smtp'), event('b', 'smtp'), event('c', 'smtp')])
      const load = store.startListLoad()
      store.removeByIds(['a'])
      store.addLockedIds('b')

      store.applyListLoad(load, [event('a', 'smtp'), event('b', 'smtp'), event('c', 'smtp', { is_pinned: true })])

      expect(ids(store.events).sort()).toEqual(['b', 'c'])
      expect(store.lockedIds.sort()).toEqual(['b', 'c'])
    })

    it('keeps an unpin made while the request ran', () => {
      const store = useEventsStore()
      store.setActiveProjectKey('p1')
      store.addList([event('a', 'smtp')])
      store.addLockedIds('a')
      const load = store.startListLoad()
      store.removeLockedIds('a')

      store.applyListLoad(load, [event('a', 'smtp', { is_pinned: true })])

      expect(store.lockedIds).toEqual([])
    })
  })
  describe('feed filters (frontend#225)', () => {
    const anna = { facets: { host: ['anna-mbp'] } }
    const max = { facets: { host: ['max-xps'] } }

    it('adds live events that match, counts the others as hidden', () => {
      const store = useEventsStore()
      store.setFilters([{ key: 'host', value: 'anna-mbp', not: false }])
      store.addList([event('a', 'sentry', anna), event('b', 'sentry', max), event('c', 'smtp')])

      expect(ids(store.events)).toEqual(['a'])
      expect(store.hiddenCount()).toBe(2)
    })

    it('counts a hidden event once, however often it is sent again', () => {
      const store = useEventsStore()
      store.setFilters([{ key: 'host', value: 'anna-mbp', not: false }])
      const ray = event('r', 'ray', max)
      store.addList([ray])
      store.addList([ray])
      store.addList([ray])

      expect(store.hiddenCount()).toBe(1)
    })

    it('counts hidden events per page type; all events count them all', () => {
      const store = useEventsStore()
      store.setFilters([{ key: 'host', value: 'anna-mbp', not: false }])
      store.addList([event('s', 'sentry', max), event('m', 'monolog', max), event('m2', 'monolog', max)])

      expect(store.hiddenCount(EventTypes.Monolog)).toBe(2)
      expect(store.hiddenCount(EventTypes.Sentry)).toBe(1)
      expect(store.hiddenCount(EventTypes.Smtp)).toBe(0)
      expect(store.hiddenCount(PAGE_TYPES.ALL_EVENT_TYPES)).toBe(3)
    })

    it('a hidden event that matches when sent again is shown and no longer counted', () => {
      const store = useEventsStore()
      store.setFilters([{ key: 'host', value: 'anna-mbp', not: false }])
      store.addList([event('r', 'ray', max)])
      store.addList([event('r', 'ray', anna)])

      expect(ids(store.events)).toEqual(['r'])
      expect(store.hiddenCount()).toBe(0)
    })

    it('a new filter starts the hidden count again', () => {
      const store = useEventsStore()
      store.setFilters([{ key: 'host', value: 'anna-mbp', not: false }])
      store.addList([event('b', 'sentry', max)])
      store.setFilters([])

      expect(store.hiddenCount()).toBe(0)
      store.addList([event('b', 'sentry', max)])
      expect(ids(store.events)).toEqual(['b'])
    })

    it('drops a list reply asked for other filters', () => {
      const store = useEventsStore()
      const load = store.startListLoad()
      store.setFilters([{ key: 'host', value: 'anna-mbp', not: false }])

      expect(store.applyListLoad(load, [event('b', 'sentry', max)])).toBe(false)
      expect(store.events).toEqual([])
    })
  })

  describe('all projects', () => {
    const several = [
      { key: 'default', name: 'Default', is_default: true },
      { key: 'shop', name: 'Shop API', is_default: false },
    ]

    it('is the first choice with several projects, and limits no request', () => {
      const store = useEventsStore()
      store.setAvailableProjects(several)

      expect(store.isAllProjects).toBe(true)
      expect(store.activeProject.name).toBe('All projects')
      expect(store.activeProjectKey).toBeUndefined()
    })

    it('stays selected after a list load', () => {
      const store = useEventsStore()
      store.setAvailableProjects(several)
      store.applyListLoad(store.startListLoad(), [event('a', 'smtp')])

      expect(store.isAllProjects).toBe(true)
    })

    it('keeps the only project, and a project chosen before', () => {
      const store = useEventsStore()
      store.setAvailableProjects([several[0]])
      expect(store.activeProjectKey).toBe('default')

      store.setActiveProjectKey('shop')
      store.setAvailableProjects(several)
      expect(store.activeProjectKey).toBe('shop')
    })

    it('takes the list that was asked for before the projects were known', () => {
      const store = useEventsStore()
      const load = store.startListLoad()
      store.setAvailableProjects(several)

      expect(store.applyListLoad(load, [event('a', 'smtp')])).toBe(true)
    })

    it('moves to all projects when a second one appears and nobody has chosen', () => {
      const store = useEventsStore()
      store.setAvailableProjects([several[0]])
      store.setAvailableProjects(several)

      expect(store.isAllProjects).toBe(true)
    })

    it('goes back to the only project left', () => {
      const store = useEventsStore()
      store.setActiveProjectKey(ALL_PROJECTS)
      store.setAvailableProjects([several[0]])

      expect(store.activeProjectKey).toBe('default')
      expect(store.projectChoices).toEqual([several[0]])
    })

    it('names a real project in the setup samples', () => {
      const store = useEventsStore()
      store.setAvailableProjects(several)
      expect(store.setupProject.key).toBe('default')

      store.setActiveProjectKey('shop')
      expect(store.setupProject.key).toBe('shop')
    })

    it('names each event\'s project only while all are on screen', () => {
      const store = useEventsStore()
      store.setAvailableProjects(several)
      store.addList([event('a', 'smtp', { project: 'shop' }), event('b', 'smtp', { project: 'unlisted' })])
      expect(store.projectNames).toEqual({ a: 'Shop API', b: 'unlisted' })

      store.setActiveProjectKey('shop')
      expect(store.projectNames).toEqual({})
    })

    it('counts an event of another project once, until it is opened, deleted or cleared', () => {
      const store = useEventsStore()
      store.setAvailableProjects(several)
      store.setActiveProjectKey('default')
      store.noteReceived({ uuid: 'a', project: 'shop' })
      store.noteReceived({ uuid: 'a', project: 'shop' })
      store.noteReceived({ uuid: 'b', project: 'shop' })
      store.noteReceived({ uuid: 'c', project: 'default' })
      expect(store.newCountOf('shop')).toBe(2)
      expect(store.newCountOf('default')).toBe(0)

      store.forgetNewEvent('a')
      expect(store.newCountOf('shop')).toBe(1)

      store.setActiveProjectKey('shop')
      expect(store.hasNewElsewhere).toBe(false)
    })

    it('keeps the counts right across thousands of events, deletes and clears', () => {
      const store = useEventsStore()
      store.setAvailableProjects(several)
      store.setActiveProjectKey('default')
      for (let i = 0; i < 3000; i++) {
        store.noteReceived({ uuid: `s${i}`, project: 'shop' })
        store.noteReceived({ uuid: `t${i}`, project: 'staging' })
      }
      store.noteReceived({ uuid: 's0', project: 'shop' })
      expect(store.newCountOf('shop')).toBe(3000)
      expect(store.newCountOf('staging')).toBe(3000)

      for (let i = 0; i < 1000; i++) store.forgetNewEvent(`s${i}`)
      store.forgetNewEvent('unknown')
      expect(store.newCountOf('shop')).toBe(2000)

      // Cleared in another tab: only that project's count goes.
      store.forgetNew('staging')
      expect(store.newCountOf('staging')).toBe(0)
      expect(store.newCountOf('shop')).toBe(2000)
      expect(store.hasNewElsewhere).toBe(true)

      // A forgotten event counts again when it comes back.
      store.noteReceived({ uuid: 't0', project: 'staging' })
      expect(store.newCountOf('staging')).toBe(1)

      store.setActiveProjectKey(ALL_PROJECTS)
      expect(store.newCountOf('shop')).toBe(0)
      expect(store.hasNewElsewhere).toBe(false)
    })

    // Review of frontend#455: each event recounted every unseen one (16k unseen → ~5 ms/event).
    it('costs the same per event with 16k unseen events of other projects', () => {
      const store = useEventsStore()
      store.setAvailableProjects(several)
      store.setActiveProjectKey('default')
      for (let i = 0; i < 16000; i++) {
        store.noteReceived({ uuid: `old${i}`, project: i % 2 ? 'shop' : 'staging' })
      }

      // What the sidebar reads on every render: the dot and a count per row.
      const started = performance.now()
      for (let i = 0; i < 1000; i++) {
        store.noteReceived({ uuid: `new${i}`, project: 'shop' })
        expect(store.hasNewElsewhere).toBe(true)
        store.newCountOf('shop')
        store.newCountOf('staging')
      }
      const perEvent = (performance.now() - started) / 1000

      expect(store.newCountOf('shop')).toBe(9000)
      // Was ~5 ms; O(1) is far below 0.5 ms even on a loaded machine.
      expect(perEvent).toBeLessThan(0.5)
    })
  })
})
