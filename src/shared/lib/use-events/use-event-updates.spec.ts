import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, ref } from 'vue'
import { useEventsStore, useSettingsStore } from '../../stores'
import { EventTypes, type ServerEvent } from '../../types'
import { useEventUpdates } from './use-event-updates'

const event = (uuid: string) =>
  ({ uuid, type: 'monolog', project: 'default', timestamp: 1, payload: {} }) as ServerEvent<unknown>

describe('useEventUpdates', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    setActivePinia(createPinia())
    useSettingsStore().availableEvents = Object.values(EventTypes)
  })
  afterEach(() => vi.useRealTimers())

  // frontend#416: an event updated in place arrives again with its uuid.
  it('calls back once for a burst of updates of the watched event, not for others', () => {
    const onUpdate = vi.fn()
    const scope = effectScope()
    scope.run(() => useEventUpdates(ref('a'), onUpdate))
    const store = useEventsStore()

    store.addList([event('b')])
    store.addList([event('a')])
    store.addList([event('a')])
    vi.advanceTimersByTime(300)

    expect(onUpdate).toHaveBeenCalledTimes(1)
    scope.stop()
  })

  it('stops with its scope', () => {
    const onUpdate = vi.fn()
    const scope = effectScope()
    scope.run(() => useEventUpdates(ref('a'), onUpdate))
    scope.stop()

    useEventsStore().addList([event('a')])
    vi.advanceTimersByTime(300)

    expect(onUpdate).not.toHaveBeenCalled()
  })
})
