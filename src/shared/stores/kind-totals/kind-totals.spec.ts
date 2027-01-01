import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { EventTypes } from '../../types'
import { useEventsStore } from '../events'
import { useKindTotals } from './kind-totals'

const event = (uuid: string, type = 'smtp') => ({ uuid, type, project: 'p1', timestamp: 1, payload: {} }) as never
let rows: unknown
const start = async () => {
  const events = useEventsStore()
  events.setActiveProjectKey('p1')
  events.addList([event('a'), event('b')])
  const totals = useKindTotals()
  await flushPromises()
  return { events, mails: () => totals.countOf(EventTypes.Smtp), of: totals.countOf }
}

describe('how much of a kind there is', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    setActivePinia(createPinia())
    rows = [{ project: 'p1', kind: 'smtp', count: 900 }, { project: 'p1', kind: 'traces', count: 7 }]
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ data: rows }))))
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('is what the server has, and what came since; an event told twice counts once', async () => {
    const { events, mails, of } = await start()
    expect(mails()).toBe(900)
    expect(of(EventTypes.Sms)).toBe(0)
    events.addList([event('c'), event('a'), event('s', 'sms')])
    expect(mails()).toBe(901)
    expect(of(EventTypes.Sms)).toBe(1)
    rows = [{ project: 'p1', kind: 'smtp', count: 950 }]
    await vi.advanceTimersByTimeAsync(1100)
    expect(mails()).toBe(950)
  })

  it('a delete takes it down at once, an answer during «Undo» does not bring it back, «Undo» does', async () => {
    const { events, mails } = await start()
    const clear = events.beginDelete(['a'] as never)
    expect(mails()).toBe(899)
    await vi.advanceTimersByTimeAsync(3000)
    expect(mails()).toBe(899)
    events.undoClear(clear)
    await flushPromises()
    expect(mails()).toBe(900)
  })

  it('an event deleted elsewhere that the browser does not hold: the server is asked again', async () => {
    const { events, mails } = await start()
    rows = [{ project: 'p1', kind: 'smtp', count: 899 }]
    events.dropByIds(['old'] as never)
    await vi.advanceTimersByTimeAsync(1100)
    expect(mails()).toBe(899)
  })

  it('«Undo» of a clear while another delete is on offer gives its number back', async () => {
    rows = [{ project: 'p1', kind: 'smtp', count: 900 }, { project: 'p1', kind: 'sms', count: 40 }]
    const { events, mails, of } = await start()
    events.addList([event('s', 'sms')])
    events.beginDelete(['a'] as never)
    const clear = events.beginClear(EventTypes.Sms)
    expect(of(EventTypes.Sms)).toBe(0)
    events.undoClear(clear)
    await flushPromises()
    expect([mails(), of(EventTypes.Sms)]).toEqual([899, 40])
  })

  it('another project while a delete is on offer: its own answer', async () => {
    const { events, mails } = await start()
    events.beginDelete(['a'] as never)
    rows = [{ project: 'p2', kind: 'smtp', count: 10 }]
    events.setActiveProjectKey('p2')
    await flushPromises()
    expect(mails()).toBe(10)
  })

  it('a clear leaves the favorites', async () => {
    const { events, mails } = await start()
    events.addLockedIds('b' as never)
    events.beginClear(EventTypes.Smtp)
    expect(mails()).toBe(1)
  })

  it('of a period, of another project until its answer, and with an older server: what the browser holds', async () => {
    const { events, mails } = await start()
    events.setPeriod('1h')
    expect(mails()).toBe(2)
    events.setPeriod('all')
    expect(mails()).toBe(900)
    events.setActiveProjectKey('p2')
    expect(mails()).toBe(events.eventsCounts(EventTypes.Smtp))
    vi.mocked(fetch).mockImplementation(async () => new Response('<!doctype html>'))
    setActivePinia(createPinia())
    expect((await start()).mails()).toBe(2)
  })

  it('every project at once: the sum of them', async () => {
    rows = [{ project: 'p1', kind: 'smtp', count: 900 }, { project: 'p2', kind: 'smtp', count: 10 }]
    expect((await start()).mails()).toBe(910)
  })

  it('the kind mcp counts calls: its cards in the feed neither add to it nor take from it', async () => {
    rows = [{ project: 'p1', kind: 'smtp', count: 900 }, { project: 'p1', kind: 'mcp', count: 157 }]
    const { events, of } = await start()
    const totals = useKindTotals()
    events.addList([event('m', 'mcp')])
    expect(of(EventTypes.Mcp)).toBe(157)
    // Of the feed: the cards the browser holds.
    expect(totals.feedCountOf(EventTypes.Mcp)).toBe(1)
    expect(totals.feedCountOf(EventTypes.Smtp)).toBe(900)
    events.removeByType(EventTypes.Mcp)
    await flushPromises()
    expect(of(EventTypes.Mcp)).toBe(157)
  })
})
