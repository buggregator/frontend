import { mount } from '@vue/test-utils'
import { expect, it } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { useShowMore } from './use-show-more'

const card = (id: string, height: number) =>
  mount(
    defineComponent({
      setup() {
        const box = ref<HTMLElement | null>(null)
        const setBox = (el: unknown) => {
          box.value = el as HTMLElement
          if (el) Object.defineProperties(el, { scrollHeight: { value: height, configurable: true }, clientHeight: { value: 200, configurable: true } })
        }
        const { isOpen, isCut, toggle } = useShowMore(() => id, box)
        return () => h('div', [h('div', { ref: setBox }), h('button', { onClick: toggle }, `${isOpen.value} ${isCut.value}`)])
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
