import { mount } from '@vue/test-utils'
import { expect, it, vi } from 'vitest'
import { computed, defineComponent, nextTick, ref } from 'vue'
import type { ServerEvent } from '@/shared/types'
import type { StreamLine } from './types'
import { useStreamPane } from './use-stream-pane'

const openId = ref<string>()
vi.mock('vue-router', () => ({ useRouter: () => ({ push: vi.fn() }) }))
vi.mock('@/shared/lib/shell', () => ({
  usePane: () => ({ name: 'detail', openId, isBeside: ref(true) }),
  usePaneList: vi.fn()
}))

const start = () => {
  const ids = ref(['a', 'b', 'c'])
  const focusedId = ref<string | null>(null)
  const rows = computed(
    () => new Map(ids.value.map((id) => [id, { line: { id, events: [{ uuid: id, type: 'smtp' }] } as unknown as StreamLine, key: id }]))
  )
  mount(
    defineComponent({
      setup: () => {
        useStreamPane({
          rows,
          opens: (line) => line.events[0] as ServerEvent<unknown>,
          reveal: vi.fn(),
          headKey: ref(undefined),
          isLoading: ref(false),
          focusedId,
          select: (id) => (focusedId.value = id),
          focusOn: vi.fn(),
          step: vi.fn()
        })
        return () => null
      }
    })
  )
  return { ids, focusedId }
}

// #12618: the page of the next event was slow, nothing was marked, and X did nothing.
it('a deleted row stays the marked one until the next takes its place', async () => {
  openId.value = 'a'
  const { ids, focusedId } = start()
  expect(focusedId.value).toBe('a')
  ids.value = ['b', 'c']
  await nextTick()
  expect(focusedId.value).toBe('a')
  openId.value = 'b'
  await nextTick()
  expect(focusedId.value).toBe('b')
})

it('an open event that no row stands for leaves none marked', async () => {
  openId.value = 'a'
  const { focusedId } = start()
  openId.value = 'elsewhere'
  await nextTick()
  expect(focusedId.value).toBeNull()
})

it('a row hidden by a search is not the marked one once another event is open', async () => {
  openId.value = 'a'
  const { ids, focusedId } = start()
  ids.value = ['b', 'c']
  await nextTick()
  openId.value = 'elsewhere'
  await nextTick()
  ids.value = ['a', 'b', 'c']
  await nextTick()
  expect(focusedId.value).toBeNull()
})
