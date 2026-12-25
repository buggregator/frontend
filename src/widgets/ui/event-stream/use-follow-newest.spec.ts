import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, ref, shallowRef } from 'vue'
import type { StreamGroup } from './types'
import { useFollowNewest } from './use-follow-newest'
import { useStreamPrefs } from './use-stream-prefs'

const group = (key: string) => ({ key, events: [{ uuid: key }], lines: [{ id: `l:${key}` }] }) as unknown as StreamGroup

describe('useFollowNewest', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    useStreamPrefs().follow.value = true
  })
  afterEach(() => {
    useStreamPrefs().follow.value = false
    vi.useRealTimers()
  })

  it('what waits is dropped when the list is asked another question', async () => {
    const groups = shallowRef<StreamGroup[]>([])
    const asked = shallowRef<unknown>(['stream'])
    const show = vi.fn()
    const page = mount(
      defineComponent({
        setup() {
          useFollowNewest({ groups, asked, isReady: ref(true), show })
          return () => h('div')
        }
      })
    )
    groups.value = [group('a')]
    await nextTick()
    groups.value = [group('b'), ...groups.value]
    await nextTick()
    expect(show).toHaveBeenCalledTimes(1)
    // Stream -> Mail: the same component, another list.
    asked.value = ['smtp']
    groups.value = [group('mail')]
    await nextTick()
    vi.advanceTimersByTime(2000)
    expect(show).toHaveBeenCalledTimes(1)
    page.unmount()
  })

  it('waits while the person is on the way to another page, then shows the newest', async () => {
    const groups = shallowRef<StreamGroup[]>([])
    const isBlocked = ref(true)
    const show = vi.fn()
    const page = mount(
      defineComponent({
        setup() {
          useFollowNewest({ groups, asked: ref('stream'), isReady: ref(true), isBlocked, show })
          return () => h('div')
        }
      })
    )
    for (const key of ['a', 'b']) {
      groups.value = [group(key), ...groups.value]
      await nextTick()
      vi.advanceTimersByTime(1000)
    }
    expect(show).not.toHaveBeenCalled()
    isBlocked.value = false
    await nextTick()
    expect(show).toHaveBeenCalledExactlyOnceWith(groups.value[0].lines[0])
    page.unmount()
  })
})
