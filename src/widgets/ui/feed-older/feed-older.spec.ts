import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { useEventsStore } from '@/shared/stores'
import { EventTypes } from '@/shared/types'
import FeedOlder from './feed-older.vue'

let see: (isIntersecting: boolean) => Promise<void>
beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  vi.stubGlobal('IntersectionObserver', class {
    constructor(callback: (entries: object[]) => void) {
      see = async (isIntersecting) => { callback([{ isIntersecting }]); await nextTick() }
    }
    observe() {}
    disconnect() {}
  })
  setActivePinia(createPinia())
  useEventsStore().openKind(EventTypes.HttpDump)
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

it('asks by itself when the end is near, once until it has come', async () => {
  const wrapper = mount(FeedOlder)
  await nextTick()
  await see(true)
  vi.advanceTimersByTime(200)
  expect(wrapper.emitted('load')).toHaveLength(1)
  useEventsStore().kind!.isLoadingOlder = true
  await nextTick()
  vi.advanceTimersByTime(1000)
  expect(wrapper.text()).toBe('Loading older events')
  expect(wrapper.emitted('load')).toHaveLength(1)
})

it('with a search on only the button does', async () => {
  const wrapper = mount(FeedOlder, { props: { isNarrowed: true } })
  await nextTick()
  await see(true)
  vi.advanceTimersByTime(1000)
  expect(wrapper.emitted('load')).toBeUndefined()
  await wrapper.get('button').trigger('click')
  expect(wrapper.emitted('load')).toHaveLength(1)
})

it('after a failure it waits for «Try again»', async () => {
  const wrapper = mount(FeedOlder)
  useEventsStore().kind!.olderError = 'The server answered 500.'
  await nextTick()
  await see(true)
  vi.advanceTimersByTime(1000)
  expect(wrapper.emitted('load')).toBeUndefined()
  expect(wrapper.text()).toContain('Could not load older events. The server answered 500.')
  expect(wrapper.get('button').text()).toBe('Try again')
})
