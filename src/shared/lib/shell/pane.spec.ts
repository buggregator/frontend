import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { computed, defineComponent, h, nextTick, ref, shallowRef } from 'vue'
import { providePane, usePaneTitle, useRoomFor, type Pane } from './pane'

const page = (setup: () => () => unknown, pane?: Partial<Pane>) => {
  const Page = defineComponent({ setup })
  return mount(
    defineComponent({
      setup() {
        if (pane) {
          providePane({
            name: 'list', width: ref(400), openId: computed(() => undefined), isAddressed: computed(() => true), isPicked: computed(() => true), isBeside: computed(() => true),
            list: shallowRef(), ownsKey: () => true, ...pane
          })
        }
        return () => h(Page)
      }
    })
  )
}

describe('a page in a pane', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('has room by the pane, whatever the window is', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
    const width = ref(400)
    const room = () => {
      const isWide = useRoomFor({ pane: 1000, window: 1280 })
      return () => String(isWide.value)
    }
    const inPane = page(room, { width })
    expect(inPane.text()).toBe('false')
    width.value = 1000
    await nextTick()
    expect(inPane.text()).toBe('true')
    // Alone on screen: the window says.
    expect(page(room).text()).toBe('true')
  })

  it('names the browser tab while the address is its own', async () => {
    const isOwn = ref(false)
    const title = ref('List: 1')
    document.title = 'Event'
    page(() => (usePaneTitle(title), () => ''), { isAddressed: computed(() => isOwn.value) })
    title.value = 'List: 2'
    await nextTick()
    expect(document.title).toBe('Event')
    isOwn.value = true
    await nextTick()
    expect(document.title).toBe('List: 2')
  })
})
