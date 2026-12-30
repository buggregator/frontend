import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useEventsStore, useProfileStore, useSettingsStore } from '../../stores'
import { EventTypes, type ServerEvent } from '../../types'
import { lastOffer, runOffer, showToast, toastMessage, toastOffers, waitLines } from '../toast'
import { UNDO_MS } from '../undo'
import { useClear } from './use-clear'

const answer = (code: number) => ({ data: { code } })
const transport = {
  deleteEventsAll: vi.fn((): Promise<unknown> => Promise.resolve(answer(200))),
  deleteEventsList: vi.fn((): Promise<unknown> => Promise.resolve(answer(200))),
  deleteEventsByType: vi.fn((): Promise<unknown> => Promise.resolve(answer(200))),
  getServerTime: vi.fn((): Promise<number | null> => Promise.resolve(100)),
  getEventsAll: vi.fn((): Promise<ServerEvent<unknown>[]> => Promise.resolve([]))
}
vi.mock('../use-api-transport', () => ({ useApiTransport: () => transport }))

const event = (uuid: string, type = 'smtp', timestamp = 50) =>
  ({ uuid, type, project: 'default', timestamp, payload: {} }) as unknown as ServerEvent<unknown>
const lines = () => toastOffers.value.map(({ message }) => message)
const ids = () => useEventsStore().events.map(({ uuid }) => uuid)

describe('useClear', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    vi.spyOn(console, 'error').mockImplementation(() => {})
    setActivePinia(createPinia())
    useSettingsStore().availableEvents = Object.values(EventTypes)
    const store = useEventsStore()
    store.setActiveProjectKey('default')
    store.initializeEvents([event('d'), event('c', 'sentry'), event('b'), event('a')])
    store.addLockedIds('a')
    transport.getEventsAll.mockResolvedValue([event('d'), event('c', 'sentry'), event('b'), { ...event('a'), is_pinned: true } as never])
  })

  afterEach(async () => {
    await vi.runAllTimersAsync()
    vi.clearAllMocks()
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('takes the events off at once and asks the server when «Undo» is gone', async () => {
    useClear().clear()

    expect(ids()).toEqual(['a'])
    expect(lines().at(-1)).toBe('Events cleared, favorites stay')
    await vi.advanceTimersByTimeAsync(UNDO_MS - 1)
    expect(transport.deleteEventsAll).not.toHaveBeenCalled()

    await vi.advanceTimersByTimeAsync(1)
    expect(transport.deleteEventsAll).toHaveBeenCalledWith({ keepPinned: true, project: 'default', until: 100, leaving: false })
    expect(ids()).toEqual(['a'])
    expect(useEventsStore().clears).toEqual([])
  })

  it('«Undo» gives them back in their order, under what came meanwhile', async () => {
    useClear().clear(EventTypes.Smtp, 'SMTP')
    expect(ids()).toEqual(['c', 'a'])
    useEventsStore().addList([event('new', 'smtp', 101)])

    transport.getEventsAll.mockRejectedValueOnce(new Error('offline'))
    runOffer()
    expect(ids()).toEqual(['new', 'd', 'c', 'b', 'a'])

    await vi.runAllTimersAsync()
    expect(ids()).toEqual(['new', 'd', 'c', 'b', 'a'])
    expect(transport.deleteEventsByType).not.toHaveBeenCalled()
  })

  // A poll or a reconnect reads the list while the server still has them.
  it('a list of the server does not bring them back, nor older ones not loaded before', async () => {
    useClear().clear(EventTypes.Smtp, 'SMTP')
    await flushPromises()
    const store = useEventsStore()
    store.applyListLoad(store.startListLoad(), [event('new', 'smtp', 101), event('d'), event('c', 'sentry'), event('old', 'smtp', 3)])

    expect(ids()).toEqual(['new', 'c'])
  })

  it('gives them back and says so when the server refuses', async () => {
    transport.deleteEventsAll.mockResolvedValueOnce(answer(400))
    useClear().clear()
    await vi.advanceTimersByTimeAsync(UNDO_MS)

    expect(toastMessage.value).toBe('Could not clear the events')
    expect(ids()).toEqual(['d', 'c', 'b', 'a'])
  })

  describe('a clear that takes a minute (#14413)', () => {
    const clearsIn = (ms: number, result: unknown) =>
      transport.deleteEventsAll.mockImplementationOnce(() => new Promise((resolve) => setTimeout(resolve, ms, result)))

    it('says so until the end, and no failure', async () => {
      clearsIn(60_000, answer(200))
      useClear().clear()
      await vi.advanceTimersByTimeAsync(UNDO_MS + 59_000)
      expect(waitLines.value).toEqual(['Clearing the events on the server…'])
      expect(toastMessage.value).toBe('')
      expect(ids()).toEqual(['a'])

      await vi.advanceTimersByTimeAsync(1000)
      expect(waitLines.value).toEqual([])
      expect(toastMessage.value).toBe('')
      expect(ids()).toEqual(['a'])
    })

    it('a refusal at the end is still told', async () => {
      clearsIn(20_000, answer(500))
      useClear().clear()
      await vi.advanceTimersByTimeAsync(UNDO_MS + 20_000)
      expect(waitLines.value).toEqual([])
      expect(toastMessage.value).toBe('Could not clear the events')
      expect(ids()).toEqual(['d', 'c', 'b', 'a'])
    })

    it('a proxy that stopped waiting is no refusal', async () => {
      clearsIn(60_000, new Response('', { status: 504 }))
      useClear().clear()
      await vi.advanceTimersByTimeAsync(UNDO_MS + 60_000)
      expect(toastMessage.value).toBe('The server is still at it: the events go when it is done')
      expect(ids()).toEqual(['a'])
    })
  })

  // Without the bound a clear would take what came meanwhile.
  it('asks for no unbounded clear when the time of the server is not known', async () => {
    transport.getServerTime.mockRejectedValueOnce(new Error('offline'))
    useClear().clear()
    await vi.advanceTimersByTimeAsync(UNDO_MS)

    expect(transport.deleteEventsAll).not.toHaveBeenCalled()
    expect(ids()).toEqual(['d', 'c', 'b', 'a'])
  })

  it('an older server without the clock is cleared as before', async () => {
    transport.getServerTime.mockResolvedValueOnce(null)
    useClear().clear()
    await vi.advanceTimersByTimeAsync(UNDO_MS)

    expect(transport.deleteEventsAll).toHaveBeenCalledWith(expect.objectContaining({ until: undefined }))
  })

  it('leaves with the page, once', async () => {
    useClear().clear()
    await flushPromises()
    window.dispatchEvent(new Event('pagehide'))
    expect(transport.deleteEventsAll).toHaveBeenCalledWith(expect.objectContaining({ until: 100, leaving: true }))

    await vi.runAllTimersAsync()
    expect(transport.deleteEventsAll).toHaveBeenCalledOnce()
  })

  // #12641: «Copied» took the «Undo» with it.
  it('another notice leaves it waiting; it goes for the project it was asked in', async () => {
    useClear().clear()
    useEventsStore().setActiveProjectKey('mobile')
    showToast('Copied')
    await flushPromises()
    expect(transport.deleteEventsAll).not.toHaveBeenCalled()
    expect(lastOffer.value).not.toBeNull()

    await vi.advanceTimersByTimeAsync(UNDO_MS)
    expect(transport.deleteEventsAll).toHaveBeenCalledWith(expect.objectContaining({ project: 'default' }))
    expect(toastOffers.value).toEqual([])
  })

  it('«Undo» after a change of the project leaves its list alone', async () => {
    useClear().clear()
    const store = useEventsStore()
    store.setActiveProjectKey('mobile')
    store.initializeEvents([{ ...event('m'), project: 'mobile' } as never])
    transport.getEventsAll.mockRejectedValueOnce(new Error('offline'))
    runOffer()

    expect(ids()).toEqual(['m'])
  })

  it('says that more goes than a filter, a period or a search shows', () => {
    const store = useEventsStore()
    store.period = '1h'
    useClear().clear()
    expect(lines().at(-1)).toBe('All events of the project cleared, also those not shown. Favorites stay')
    store.period = 'all'
    store.searchQuery = 'x'
    useClear().clear(EventTypes.Smtp, 'SMTP')
    expect(lines().at(-1)).toBe('All SMTP events of the project cleared, also those not shown. Favorites stay')
  })

  it('two clears wait side by side, each with its «Undo»', async () => {
    transport.deleteEventsByType.mockResolvedValueOnce(answer(500))
    useClear().clear(EventTypes.Smtp, 'SMTP')
    await vi.advanceTimersByTimeAsync(1000)
    useClear().clear(EventTypes.Sentry, 'Sentry')
    expect(lines()).toEqual(['SMTP events cleared, favorites stay', 'Sentry events cleared, favorites stay'])

    await vi.advanceTimersByTimeAsync(UNDO_MS - 1000)
    expect(transport.deleteEventsByType).toHaveBeenCalledOnce()
    expect(toastMessage.value).toBe('Could not clear the events')
    expect(lines()).toEqual(['Sentry events cleared, favorites stay'])
  })

  it('shows an event that was updated after the click: the server keeps it', async () => {
    useClear().clear()
    await flushPromises()
    useEventsStore().addList([event('b', 'smtp', 101)])
    expect(ids()).toEqual(['b', 'a'])
  })

  it('goes before a sign-out takes the token', async () => {
    const order: string[] = []
    transport.deleteEventsAll.mockImplementationOnce(() => { order.push('clear'); return Promise.resolve(answer(200)) })
    vi.stubGlobal('fetch', vi.fn((url: string) => { order.push(url.split('/api/')[1]); return Promise.resolve(new Response('{}')) }))
    const profile = useProfileStore()
    profile.token = 't'
    useClear().clear()
    await profile.logout()
    expect(order).toEqual(['clear', 'auth/logout'])
    expect(toastOffers.value).toEqual([])
  })

  // #12616: one event had no way back.
  describe('delete', () => {
    it('takes the event off at once, asks the server when «Undo» is gone', async () => {
      expect(useClear().remove(['b'])).toBe(true)
      expect(ids()).toEqual(['d', 'c', 'a'])
      expect(lines().at(-1)).toBe('Event deleted')
      // A list the server sends meanwhile still has it, and older events too.
      const store = useEventsStore()
      await flushPromises()
      store.applyListLoad(store.startListLoad(), [event('d'), event('b'), event('old', 'smtp', 3)])
      expect(ids()).toEqual(['d', 'old'])

      await vi.advanceTimersByTimeAsync(UNDO_MS)
      expect(transport.deleteEventsList).toHaveBeenCalledExactlyOnceWith(['b'], { keepPinned: true, project: 'default', until: 100, leaving: false })
      expect(store.clears).toEqual([])
    })

    it('«Undo» puts it back in its place and nothing is asked', async () => {
      const onBack = vi.fn()
      useClear().remove(['c', 'b'], { onBack })
      expect(lines().at(-1)).toBe('2 events deleted')
      transport.getEventsAll.mockRejectedValueOnce(new Error('offline'))
      runOffer()
      expect(ids()).toEqual(['d', 'c', 'b', 'a'])
      expect(onBack).toHaveBeenCalledOnce()
      await vi.advanceTimersByTimeAsync(UNDO_MS)
      expect(transport.deleteEventsList).not.toHaveBeenCalled()
    })

    // #12641: the first of two was lost.
    it('quick deletions share a line, one «Undo» brings all back in their order', async () => {
      const onBack = vi.fn()
      useClear().remove(['d'], { onBack })
      await vi.advanceTimersByTimeAsync(UNDO_MS - 1)
      useClear().remove(['c', 'b'], { onBack })
      expect(lines()).toEqual(['3 events deleted'])
      await vi.advanceTimersByTimeAsync(UNDO_MS - 1)
      expect(transport.deleteEventsList).not.toHaveBeenCalled()

      const lists = transport.getEventsAll.mock.calls.length
      transport.getEventsAll.mockRejectedValueOnce(new Error('offline'))
      runOffer()
      expect(ids()).toEqual(['d', 'c', 'b', 'a'])
      expect(onBack).toHaveBeenCalledTimes(2)
      expect(transport.getEventsAll).toHaveBeenCalledTimes(lists + 1)
      await vi.advanceTimersByTimeAsync(UNDO_MS)
      expect(transport.deleteEventsList).not.toHaveBeenCalled()
    })

    it('each goes to the server with its own time; what is refused comes back alone', async () => {
      transport.deleteEventsList.mockResolvedValueOnce(answer(500))
      transport.getEventsAll.mockRejectedValueOnce(new Error('offline'))
      useClear().remove(['d'])
      await flushPromises()
      transport.getServerTime.mockResolvedValueOnce(107)
      useClear().remove(['b'])
      await vi.advanceTimersByTimeAsync(UNDO_MS)
      expect(transport.deleteEventsList).toHaveBeenCalledWith(['d'], expect.objectContaining({ until: 100 }))
      expect(transport.deleteEventsList).toHaveBeenCalledWith(['b'], expect.objectContaining({ until: 107 }))
      expect(toastMessage.value).toBe('Could not delete the event')
      expect(ids()).toEqual(['d', 'c', 'a'])
    })

    it('a deletion after the line is gone has a line of its own', async () => {
      useClear().remove(['d'])
      await vi.advanceTimersByTimeAsync(UNDO_MS)
      useClear().remove(['b'])
      expect(lines()).toEqual(['Event deleted'])
      runOffer()
      useClear().remove(['b'])
      expect(lines()).toEqual(['Event deleted'])
    })

    // #12644: the «Undo» of the deletion gave nothing back, the clear held it.
    it('a clear takes the waiting deletions into its line: one «Undo» for all', async () => {
      transport.getEventsAll.mockRejectedValue(new Error('offline'))
      useClear().remove(['b'])
      await flushPromises()
      useClear().clear(EventTypes.Smtp, 'SMTP')
      expect(lines()).toEqual(['SMTP events cleared, favorites stay'])
      runOffer()
      expect(ids()).toEqual(['d', 'c', 'b', 'a'])

      useClear().remove(['b'])
      useClear().clear(EventTypes.Smtp, 'SMTP')
      useClear().remove(['c'])
      expect(lines()).toEqual(['SMTP events cleared, favorites stay', 'Event deleted'])
      await vi.advanceTimersByTimeAsync(UNDO_MS)
      expect(transport.deleteEventsList.mock.calls.map(([sent]: unknown[]) => sent)).toEqual([['b'], ['c']])
      expect(transport.deleteEventsByType).toHaveBeenCalledOnce()
    })

    it('refused both, it says that the clear failed', async () => {
      transport.deleteEventsList.mockResolvedValueOnce(answer(500))
      transport.deleteEventsByType.mockResolvedValueOnce(answer(500))
      useClear().remove(['b'])
      useClear().clear(EventTypes.Smtp, 'SMTP')
      await vi.advanceTimersByTimeAsync(UNDO_MS)
      expect(toastMessage.value).toBe('Could not clear the events')
      expect(ids()).toEqual(['d', 'c', 'b', 'a'])
    })

    it('a clear of another type leaves the line of a deletion alone', () => {
      useClear().remove(['b'])
      useClear().clear(EventTypes.Sentry, 'Sentry')
      expect(lines()).toEqual(['Event deleted', 'Sentry events cleared, favorites stay'])
    })

    it('all of a line leave with the page', async () => {
      useClear().remove(['d'])
      useClear().remove(['b'])
      await flushPromises()
      window.dispatchEvent(new Event('pagehide'))
      expect(transport.deleteEventsList).toHaveBeenCalledTimes(2)
      expect(toastOffers.value).toEqual([])
    })

    it('names the project it was asked in, also when another one is on screen by then', async () => {
      useClear().remove(['b'])
      useEventsStore().setActiveProjectKey('mobile')
      await vi.advanceTimersByTimeAsync(UNDO_MS)
      expect(transport.deleteEventsList).toHaveBeenCalledExactlyOnceWith(['b'], expect.objectContaining({ project: 'default' }))
    })

    it('leaves favorites alone', () => {
      expect(useClear().remove(['a'])).toBe(false)
      expect(toastOffers.value).toEqual([])
      expect(ids()).toEqual(['d', 'c', 'b', 'a'])
    })

    it('gives it back and says so when the server refuses', async () => {
      transport.deleteEventsList.mockResolvedValueOnce(answer(500))
      useClear().remove(['b'])
      await vi.advanceTimersByTimeAsync(UNDO_MS)
      expect(toastMessage.value).toBe('Could not delete the event')
      expect(ids()).toEqual(['d', 'c', 'b', 'a'])
    })

    it('needs no clock: the event is named', async () => {
      transport.getServerTime.mockRejectedValueOnce(new Error('offline'))
      useClear().remove(['b'])
      await flushPromises()
      window.dispatchEvent(new Event('pagehide'))
      expect(transport.deleteEventsList).toHaveBeenCalledExactlyOnceWith(['b'], { keepPinned: true, project: 'default', until: undefined, leaving: true })
    })
  })
})
