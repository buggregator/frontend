import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { useEventsStore } from '../../stores'
import { useShowMore } from './use-show-more'

beforeEach(() => setActivePinia(createPinia()))

const card = (id: string, height: number) =>
  mount(
    defineComponent({
      setup() {
        const box = ref<HTMLElement | null>(null)
        const setBox = (el: unknown) => {
          box.value = el as HTMLElement
          if (el) Object.defineProperties(el, { scrollHeight: { value: height, configurable: true }, clientHeight: { value: 200, configurable: true } })
        }
        const { isOpen, isCut, room, toggle } = useShowMore(() => id, box)
        return () => h('div', { 'data-room': room.value }, [h('div', { ref: setBox }, [h('p', { class: 'message-text' }, useEventsStore().searchQuery && h('mark'))]), h('button', { onClick: toggle }, `${isOpen.value} ${isCut.value}`)])
      }
    })
  )

it('says when a box hides something', async () => {
  const [long, short] = [card('long', 300), card('short', 201)]
  await nextTick()
  expect(long.get('button').text()).toBe('false true')
  expect(short.get('button').text()).toBe('false false')
})

it('a card opened stays open when the feed mounts it again, others do not', async () => {
  const first = card('one', 300)
  await first.get('button').trigger('click')
  first.unmount()
  const again = card('one', 300)
  expect(again.get('button').text()).toMatch(/^true/)
  expect(card('two', 300).get('button').text()).toMatch(/^false/)
  await again.get('button').trigger('click')
  expect(again.get('button').text()).toMatch(/^false/)
})

it('gives the first hit of the search room above the fade, and takes it back', async () => {
  const one = card('hit', 300)
  const room = () => one.attributes('data-room')
  expect(room()).toBe('0px')
  const rect = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect')
  rect.mockImplementation(function (this: HTMLElement) {
    return (this.tagName === 'MARK' ? { bottom: 320 } : { top: 100 }) as unknown as DOMRect
  })
  useEventsStore().searchQuery = 'word'
  await flushPromises()
  expect(room()).toBe('266px')
  useEventsStore().searchQuery = ''
  await flushPromises()
  expect(room()).toBe('0px')
  rect.mockRestore()
})
