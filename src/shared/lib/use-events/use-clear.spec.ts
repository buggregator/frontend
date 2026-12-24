import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useEventsStore, useProfileStore, useSettingsStore } from '../../stores'
import { EventTypes, type ServerEvent } from '../../types'
import { runToastAction, showToast, toastAction, toastMessage } from '../toast'
import { UNDO_MS, useClear } from './use-clear'

const answer = (code: number) => ({ data: { code } })
const transport = {
  deleteEventsAll: vi.fn((): Promise<unknown> => Promise.resolve(answer(200))),
  deleteEventsByType: vi.fn((): Promise<unknown> => Promise.resolve(answer(200))),
  getServerTime: vi.fn((): Promise<number | null> => Promise.resolve(100)),
  getEventsAll: vi.fn((): Promise<ServerEvent<unknown>[]> => Promise.resolve([]))
}
vi.mock('../use-api-transport', () => ({ useApiTransport: () => transport }))

const event = (uuid: string, type = 'smtp', timestamp = 50) =>
  ({ uuid, type, project: 'default', timestamp, payload: {} }) as unknown as ServerEvent<unknown>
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
    useClear()()

    expect(ids()).toEqual(['a'])
    expect(toastMessage.value).toBe('Events cleared, favorites stay')
    await vi.advanceTimersByTimeAsync(UNDO_MS - 1)
    expect(transport.deleteEventsAll).not.toHaveBeenCalled()

    await vi.advanceTimersByTimeAsync(1)
    expect(transport.deleteEventsAll).toHaveBeenCalledWith({ keepPinned: true, project: 'default', until: 100, leaving: false })
    expect(ids()).toEqual(['a'])
    expect(useEventsStore().clears).toEqual([])
  })

  it('«Undo» gives them back in their order, under what came meanwhile', async () => {
    useClear()(EventTypes.Smtp, 'SMTP')
    expect(ids()).toEqual(['c', 'a'])
    useEventsStore().addList([event('new', 'smtp', 101)])

    transport.getEventsAll.mockRejectedValueOnce(new Error('offline'))
    runToastAction()
    expect(ids()).toEqual(['new', 'd', 'c', 'b', 'a'])

    await vi.runAllTimersAsync()
    expect(ids()).toEqual(['new', 'd', 'c', 'b', 'a'])
    expect(transport.deleteEventsByType).not.toHaveBeenCalled()
  })

  // A poll or a reconnect reads the list while the server still has them.
  it('a list of the server does not bring them back, nor older ones not loaded before', async () => {
    useClear()(EventTypes.Smtp, 'SMTP')
    await flushPromises()
    const store = useEventsStore()
    store.applyListLoad(store.startListLoad(), [event('new', 'smtp', 101), event('d'), event('c', 'sentry'), event('old', 'smtp', 3)])

    expect(ids()).toEqual(['new', 'c'])
  })

  it('gives them back and says so when the server refuses', async () => {
    transport.deleteEventsAll.mockResolvedValueOnce(answer(400))
    useClear()()
    await vi.advanceTimersByTimeAsync(UNDO_MS)

    expect(toastMessage.value).toBe('Could not clear the events')
    expect(ids()).toEqual(['d', 'c', 'b', 'a'])
  })

  // Without the bound a clear would take what came meanwhile.
  it('asks for no unbounded clear when the time of the server is not known', async () => {
    transport.getServerTime.mockRejectedValueOnce(new Error('offline'))
    useClear()()
    await vi.advanceTimersByTimeAsync(UNDO_MS)

    expect(transport.deleteEventsAll).not.toHaveBeenCalled()
    expect(ids()).toEqual(['d', 'c', 'b', 'a'])
  })

  it('an older server without the clock is cleared as before', async () => {
    transport.getServerTime.mockResolvedValueOnce(null)
    useClear()()
    await vi.advanceTimersByTimeAsync(UNDO_MS)

    expect(transport.deleteEventsAll).toHaveBeenCalledWith(expect.objectContaining({ until: undefined }))
  })

  it('leaves with the page, once', async () => {
    useClear()()
    await flushPromises()
    window.dispatchEvent(new Event('pagehide'))
    expect(transport.deleteEventsAll).toHaveBeenCalledWith(expect.objectContaining({ until: 100, leaving: true }))

    await vi.runAllTimersAsync()
    expect(transport.deleteEventsAll).toHaveBeenCalledOnce()
  })

  it('another notice sends it, for the project it was asked in', async () => {
    useClear()()
    useEventsStore().setActiveProjectKey('mobile')
    showToast('Copied')
    await flushPromises()

    expect(transport.deleteEventsAll).toHaveBeenCalledWith(expect.objectContaining({ project: 'default' }))
    expect(toastAction.value).toBeNull()
  })

  it('«Undo» after a change of the project leaves its list alone', async () => {
    useClear()()
    const store = useEventsStore()
    store.setActiveProjectKey('mobile')
    store.initializeEvents([{ ...event('m'), project: 'mobile' } as never])
    transport.getEventsAll.mockRejectedValueOnce(new Error('offline'))
    runToastAction()

    expect(ids()).toEqual(['m'])
  })

  it('says that more goes than a filter, a period or a search shows', () => {
    const store = useEventsStore()
    store.period = '1h'
    useClear()()
    expect(toastMessage.value).toBe('All events of the project cleared, also those not shown. Favorites stay')
    store.period = 'all'
    store.searchQuery = 'x'
    useClear()(EventTypes.Smtp, 'SMTP')
    expect(toastMessage.value).toBe('All SMTP events of the project cleared, also those not shown. Favorites stay')
  })

  it('a refused clear leaves the «Undo» of the next one alone and is said after it', async () => {
    transport.deleteEventsByType.mockResolvedValueOnce(answer(500))
    useClear()(EventTypes.Smtp, 'SMTP')
    useClear()(EventTypes.Sentry, 'Sentry')
    await vi.advanceTimersByTimeAsync(1000)
    expect(toastMessage.value).toBe('Sentry events cleared, favorites stay')
    expect(transport.deleteEventsByType).toHaveBeenCalledOnce()

    await vi.advanceTimersByTimeAsync(UNDO_MS)
    expect(toastMessage.value).toBe('Could not clear the events')
  })

  it('shows an event that was updated after the click: the server keeps it', async () => {
    useClear()()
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
    useClear()()
    await profile.logout()
    expect(order).toEqual(['clear', 'auth/logout'])
    expect(toastAction.value).toBeNull()
  })
})
