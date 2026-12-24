import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useEventsStore, useSettingsStore } from '../../stores'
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
    useClear()('Events cleared')

    expect(ids()).toEqual(['a'])
    expect(toastMessage.value).toBe('Events cleared')
    await vi.advanceTimersByTimeAsync(UNDO_MS - 1)
    expect(transport.deleteEventsAll).not.toHaveBeenCalled()

    await vi.advanceTimersByTimeAsync(1)
    expect(transport.deleteEventsAll).toHaveBeenCalledWith({ keepPinned: true, project: 'default', until: 100, leaving: false })
    expect(ids()).toEqual(['a'])
    expect(useEventsStore().clears).toEqual([])
  })

  it('«Undo» gives them back in their order, under what came meanwhile', async () => {
    useClear()('SMTP events cleared', EventTypes.Smtp)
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
    useClear()('SMTP events cleared', EventTypes.Smtp)
    await flushPromises()
    const store = useEventsStore()
    store.applyListLoad(store.startListLoad(), [event('new', 'smtp', 101), event('d'), event('c', 'sentry'), event('old', 'smtp', 3)])

    expect(ids()).toEqual(['new', 'c'])
  })

  it('gives them back and says so when the server refuses', async () => {
    transport.deleteEventsAll.mockResolvedValueOnce(answer(400))
    useClear()('Events cleared')
    await vi.advanceTimersByTimeAsync(UNDO_MS)

    expect(toastMessage.value).toBe('Could not clear the events')
    expect(ids()).toEqual(['d', 'c', 'b', 'a'])
  })

  // Without the bound a clear would take what came meanwhile.
  it('asks for no unbounded clear when the time of the server is not known', async () => {
    transport.getServerTime.mockRejectedValueOnce(new Error('offline'))
    useClear()('Events cleared')
    await vi.advanceTimersByTimeAsync(UNDO_MS)

    expect(transport.deleteEventsAll).not.toHaveBeenCalled()
    expect(ids()).toEqual(['d', 'c', 'b', 'a'])
  })

  it('an older server without the clock is cleared as before', async () => {
    transport.getServerTime.mockResolvedValueOnce(null)
    useClear()('Events cleared')
    await vi.advanceTimersByTimeAsync(UNDO_MS)

    expect(transport.deleteEventsAll).toHaveBeenCalledWith(expect.objectContaining({ until: undefined }))
  })

  it('leaves with the page, once', async () => {
    useClear()('Events cleared')
    await flushPromises()
    window.dispatchEvent(new Event('pagehide'))
    expect(transport.deleteEventsAll).toHaveBeenCalledWith(expect.objectContaining({ until: 100, leaving: true }))

    await vi.runAllTimersAsync()
    expect(transport.deleteEventsAll).toHaveBeenCalledOnce()
  })

  it('another notice sends it, for the project it was asked in', async () => {
    useClear()('Events cleared')
    useEventsStore().setActiveProjectKey('mobile')
    showToast('Copied')
    await flushPromises()

    expect(transport.deleteEventsAll).toHaveBeenCalledWith(expect.objectContaining({ project: 'default' }))
    expect(toastAction.value).toBeNull()
  })

  it('«Undo» after a change of the project leaves its list alone', async () => {
    useClear()('Events cleared')
    const store = useEventsStore()
    store.setActiveProjectKey('mobile')
    store.initializeEvents([{ ...event('m'), project: 'mobile' } as never])
    transport.getEventsAll.mockRejectedValueOnce(new Error('offline'))
    runToastAction()

    expect(ids()).toEqual(['m'])
  })
})
