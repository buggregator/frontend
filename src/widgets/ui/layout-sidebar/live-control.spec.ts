import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { useConnectionStore, useEventsStore } from '@/shared/stores'
import LiveControl from './live-control.vue'

describe('LiveControl', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    setActivePinia(createPinia())
  })
  afterEach(() => vi.useRealTimers())

  const start = (collapsed = false) => {
    const w = mount(LiveControl, { props: { collapsed } })
    return { w, connection: useConnectionStore(), events: useEventsStore() }
  }

  it('pauses the app and resumes it, and says how much came', async () => {
    const { w, connection, events } = start()
    connection.addWSConnection()
    await nextTick()
    expect(w.text()).toContain('Live')

    await w.trigger('click')
    expect(events.isPaused).toBe(true)
    events.noteStored(undefined)
    await nextTick()
    expect(w.get('[data-test="live-count"]').text()).toBe('1 new')
    expect(w.attributes('aria-label')).toBe('Paused, 1 new. Click to resume (P)')

    await w.trigger('click')
    expect(events.isPaused).toBe(false)
  })

  it('a narrow menu has a badge up to 99+', async () => {
    const { w, connection, events } = start(true)
    connection.addWSConnection()
    events.pause()
    for (let i = 0; i < 120; i++) events.noteStored(undefined)
    await nextTick()
    expect(w.text()).toBe('99+')
  })

  it('connecting, lost after 3 s, reconnecting; a click does nothing meanwhile', async () => {
    const { w, connection, events } = start()
    connection.removeWSConnection()
    await nextTick()
    expect(w.text()).toBe('Connecting')
    expect(w.attributes('aria-disabled')).toBe('true')

    // The client says it again on every retry: the time is not started over.
    vi.advanceTimersByTime(2000)
    connection.removeWSConnection()
    vi.advanceTimersByTime(1000)
    connection.removeWSConnection()
    await nextTick()
    expect(w.text()).toBe('Disconnected')
    await w.trigger('click')
    expect(events.isPaused).toBe(false)

    connection.addWSConnection()
    connection.removeWSConnection()
    await nextTick()
    expect(w.text()).toBe('Reconnecting')
  })

  it('a pause is kept through a drop', async () => {
    const { w, connection, events } = start()
    connection.addWSConnection()
    events.pause()
    connection.removeWSConnection()
    await nextTick()
    expect(w.text()).toBe('Reconnecting')
    connection.addWSConnection()
    await nextTick()
    expect(w.text()).toContain('Paused')
  })
})
