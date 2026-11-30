import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick } from 'vue'
import { useEventsStore, useSettingsStore } from '../../stores'
import type { ServerEvent } from '../../types'
import { toastMessage } from '../use-keyboard-nav'
import { reloadStickyEvents, useStickyEvents } from './use-sticky-events'
import { useStickyFromServer } from './use-sticky-from-server'
import { useStickyLimitFit } from './use-sticky-limit-fit'

const transport = {
  pinEvent: vi.fn((): Promise<unknown> => Promise.resolve({ data: { code: 200, data: null } })),
  unpinEvent: vi.fn((): Promise<unknown> => Promise.resolve({ data: { code: 200, data: null } })),
  rayContinueExecution: vi.fn(),
  rayStopExecution: vi.fn(),
}

vi.mock('../use-api-transport', () => ({ useApiTransport: () => transport }))

const event = (uuid: string): ServerEvent<unknown> => ({
  uuid, type: 'var-dump', payload: {}, project: 'default', timestamp: 1,
})

describe('useStickyEvents', () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    setActivePinia(createPinia())
    useSettingsStore().availableEvents = ['var-dump']
    useEventsStore().addList(['a', 'b', 'c', 'd'].map(event))
    reloadStickyEvents()
    transport.pinEvent.mockClear()
    toastMessage.value = ''
  })

  it('keeps sticky events in the order made sticky, in local storage', () => {
    const s = useStickyEvents()
    s.stick('c')
    s.stick('a')

    expect(s.presentIds.value).toEqual(['c', 'a'])
    expect(JSON.parse(localStorage.getItem('sticky_events')!)).toEqual(['c', 'a'])
  })

  it('pins an event made sticky, and keeps the pin on unstick', async () => {
    const s = useStickyEvents()
    s.stick('a')
    await Promise.resolve()

    expect(transport.pinEvent).toHaveBeenCalledWith('a')
    expect(useEventsStore().lockedIds).toContain('a')

    s.unstick('a')
    expect(s.isSticky('a')).toBe(false)
    expect(useEventsStore().lockedIds).toContain('a')
  })

  it('does not pin again an event already pinned', () => {
    useEventsStore().addLockedIds('a')
    useStickyEvents().stick('a')
    expect(transport.pinEvent).not.toHaveBeenCalled()
  })

  it('refuses past the limit with a notice', () => {
    useSettingsStore().setStickyLimit(2)
    const s = useStickyEvents()
    s.stick('a')
    s.stick('b')

    expect(s.stick('c')).toBe(false)
    expect(s.presentIds.value).toEqual(['a', 'b'])
    expect(toastMessage.value).toContain('2 sticky events are the limit')
  })

  it('releases the oldest when the server makes one sticky past the limit', () => {
    useSettingsStore().setStickyLimit(2)
    const s = useStickyEvents()
    s.stick('a')
    s.stick('b')
    s.stickFromServer('c')

    expect(s.presentIds.value).toEqual(['b', 'c'])
  })

  it('toggles', () => {
    const s = useStickyEvents()
    expect(s.toggle('a')).toBe(true)
    expect(s.toggle('a')).toBe(false)
    expect(s.isSticky('a')).toBe(false)
  })
})

describe('useStickyFromServer', () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    setActivePinia(createPinia())
    useSettingsStore().availableEvents = ['var-dump']
    reloadStickyEvents()
  })

  it('makes a new event sticky when the server says so, once', () => {
    const scope = effectScope()
    scope.run(() => useStickyFromServer())
    const store = useEventsStore()
    const s = useStickyEvents()

    store.addList([event('a'), { ...event('b'), is_sticky: true }, { ...event('c'), payload: { is_sticky: true } }])
    expect(s.presentIds.value).toEqual(['b', 'c'])

    // the same event again (a replace) does not re-stick it after an unstick
    s.unstick('b')
    store.addList([{ ...event('b'), is_sticky: true }])
    expect(s.isSticky('b')).toBe(false)
    scope.stop()
  })
})

describe('useStickyLimitFit', () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    setActivePinia(createPinia())
    useSettingsStore().availableEvents = ['var-dump']
    useEventsStore().addList(['a', 'b', 'c', 'd'].map(event))
    reloadStickyEvents()
  })

  it('releases the oldest sticky events when the limit is lowered', async () => {
    const scope = effectScope()
    scope.run(() => useStickyLimitFit())
    const settings = useSettingsStore()
    settings.setStickyLimit(4)
    const s = useStickyEvents()
    ;['a', 'b', 'c', 'd'].forEach((id) => s.stick(id))

    settings.setStickyLimit(2)
    await nextTick()

    expect(s.presentIds.value).toEqual(['c', 'd'])
    // the pin stays, as on any unstick
    expect(useEventsStore().lockedIds).toContain('a')
    scope.stop()
  })
})
