import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useEventsStore, useSettingsStore } from '../../stores'
import { EventTypes, type ServerEvent } from '../../types'
import { toastOffers, waitLines } from '../toast'
import { sendWaitingClears } from '../waiting-clears'
import { useClear } from './use-clear'
import { useEvents } from './use-events'

const calls: string[] = []
const ok = (name: string) => vi.fn((): Promise<unknown> => { calls.push(name); return Promise.resolve({ data: { code: 200 } }) })
const t = {
  deleteEventsAll: ok('clear'), deleteEventsList: ok('delete'), deleteEventsByType: ok('clear'), pinEvent: ok('pin'), unpinEvent: ok('unpin'),
  getServerTime: vi.fn((): Promise<number | null> => Promise.resolve(100)),
  getEventsAll: vi.fn(() => Promise.resolve([]))
}
vi.mock('../use-api-transport', () => ({ useApiTransport: () => t }))
const event = (uuid: string) => ({ uuid, type: 'smtp', project: 'default', timestamp: 50, payload: {} }) as unknown as ServerEvent<unknown>

beforeEach(() => {
  calls.length = 0
  vi.useFakeTimers()
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  vi.spyOn(console, 'error').mockImplementation(() => {})
  setActivePinia(createPinia())
  useSettingsStore().availableEvents = Object.values(EventTypes)
  useEventsStore().setActiveProjectKey('default')
  useEventsStore().initializeEvents([event('b'), event('a')])
  useEventsStore().addLockedIds('a')
})
afterEach(async () => { await vi.runAllTimersAsync(); vi.clearAllMocks(); vi.useRealTimers(); vi.unstubAllGlobals() })

it('1: a favorite of the click is not taken by a clear that waits', async () => {
  useClear().clear()
  await flushPromises()
  await useEvents().lockedIds.remove('a')
  await vi.runAllTimersAsync()
  expect(calls).toEqual(['clear', 'unpin'])
})
it('2: an event taken out of favorites ends no deletion: that one names its events', async () => {
  useClear().remove(['b'])
  await useEvents().lockedIds.remove('a')
  expect(calls).toEqual(['unpin'])
  expect(toastOffers.value).toHaveLength(1)
})
it('4: no clear without a bound when the clock failed and the page is left', async () => {
  useEventsStore().initializeEvents([])
  t.getServerTime.mockRejectedValueOnce(new Error('offline'))
  useClear().clear()
  await vi.advanceTimersByTimeAsync(5000)
  window.dispatchEvent(new Event('pagehide'))
  expect(t.deleteEventsAll).not.toHaveBeenCalled()
})
it('5: a page that comes back does not offer «Undo» for what was sent', async () => {
  useClear().clear()
  await flushPromises()
  window.dispatchEvent(new Event('pagehide'))
  expect(toastOffers.value).toEqual([])
  expect(useEventsStore().clears).toEqual([])
})
it('6: a favorite pressed while the server clears for long says why it waits', async () => {
  t.deleteEventsAll.mockImplementationOnce(() => new Promise((resolve) => setTimeout(resolve, 30_000, { data: { code: 200 } })))
  useClear().clear()
  await flushPromises()
  const removed = useEvents().lockedIds.remove('a')
  await vi.advanceTimersByTimeAsync(29_000)
  expect(waitLines.value).toContain('The event leaves favorites after the clear')
  expect(calls).toEqual([])
  await vi.advanceTimersByTimeAsync(1000)
  expect(await removed).toBe(true)
  expect(calls).toEqual(['unpin'])
  expect(waitLines.value).toEqual([])
})
it('7: a sign-out waits until a clear is sent, not until a long one is over', async () => {
  t.deleteEventsAll.mockImplementationOnce(() => new Promise((resolve) => setTimeout(resolve, 60_000, { data: { code: 200 } })))
  useClear().clear()
  const signedOut = vi.fn()
  sendWaitingClears().then(signedOut)
  await vi.advanceTimersByTimeAsync(4999)
  expect(t.deleteEventsAll).toHaveBeenCalledOnce()
  expect(signedOut).not.toHaveBeenCalled()
  await vi.advanceTimersByTimeAsync(1)
  expect(signedOut).toHaveBeenCalledOnce()
})
