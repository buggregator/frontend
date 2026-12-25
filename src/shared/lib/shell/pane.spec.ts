import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { computed, defineComponent, h, nextTick, ref, shallowRef } from 'vue'
import { providePane, usePaneList, usePaneTitle, useRoomFor, useRowList, type Pane, type PaneList } from './pane'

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

  it('a list is rows beside the open one, a table where it is wide, and says what it opens', async () => {
    const width = ref(400)
    const list = shallowRef<PaneList>()
    const inPane = page(() => {
      const asRows = useRowList(() => [{ id: 'a', to: '/a' }], () => false)
      return () => String(asRows.value)
    }, { width, list })
    expect(inPane.text()).toBe('true')
    expect(list.value).toMatchObject({ offers: [{ id: 'a', to: '/a' }], isLoading: false, canBeWide: true })
    width.value = 1200
    await nextTick()
    expect(inPane.text()).toBe('false')
    inPane.unmount()
    expect(list.value).toBeUndefined()
  })

  it('of two lists of one page the one on screen speaks', async () => {
    const list = shallowRef<PaneList>()
    const isFirst = ref(true)
    const say = (id: string) => ({ offers: [{ id, to: '/' }], isLoading: false })
    page(() => {
      usePaneList(() => (isFirst.value ? say('first') : undefined))
      usePaneList(() => (isFirst.value ? undefined : say('second')))
      return () => ''
    }, { list })
    expect(list.value?.offers[0].id).toBe('first')
    isFirst.value = false
    await nextTick()
    expect(list.value?.offers[0].id).toBe('second')
    isFirst.value = true
    await nextTick()
    expect(list.value?.offers[0].id).toBe('first')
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
