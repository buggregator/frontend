import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { pickSection, useSectionSpy } from './use-section-spy'

// Settings at 1440×900: the whole page is barely taller than the view.
const boxes = (scroll: number) => [
  { id: 'appearance', top: 20 - scroll },
  { id: 'keyboard', top: 260 - scroll },
  { id: 'editor', top: 440 - scroll },
  { id: 'updates', top: 640 - scroll }
]

describe('pickSection', () => {
  it('marks the first section at the top', () => {
    expect(pickSection(boxes(0), { height: 900, progress: 0 })).toBe('appearance')
  })

  it('marks the last section at the end of a short page', () => {
    expect(pickSection(boxes(202), { height: 900, progress: 1 })).toBe('updates')
  })

  // 600 px high, 404 px to scroll: each section gets its turn on the way down.
  it('gives every section a turn while scrolling down', () => {
    const marks = new Set<string>()
    for (let scroll = 0; scroll <= 404; scroll += 20) {
      marks.add(pickSection(boxes(scroll), { height: 600, progress: scroll / 404 })!)
    }
    expect([...marks]).toEqual(['appearance', 'keyboard', 'editor', 'updates'])
  })

  it('marks nothing without sections', () => {
    expect(pickSection([], { height: 900, progress: 0 })).toBeUndefined()
  })
})

describe('useSectionSpy', () => {
  const mountSpy = (
    hash: ReturnType<typeof ref<string>>,
    ids = () => ['appearance', 'keyboard', 'editor', 'updates']
  ) => {
    let api!: ReturnType<typeof useSectionSpy>
    mount(
      defineComponent({
        setup() {
          api = useSectionSpy(ids, () => hash.value ?? '')
          return () => h('div')
        }
      })
    )
    return api
  }

  // Another look makes the page anew within one update.
  it('a page made anew does not mark the section of the link again once the person moved', async () => {
    const hash = ref('#updates')
    const key = ref(0)
    let spy!: ReturnType<typeof useSectionSpy>
    const Content = defineComponent({
      setup() {
        spy = useSectionSpy(() => ['appearance', 'updates'], () => hash.value)
        return () => h('div', { id: 'appearance' })
      }
    })
    const page = mount(
      defineComponent({ setup: () => () => h('div', { style: 'overflow-y: auto' }, [h(Content, { key: key.value })]) }),
      { attachTo: document.body }
    )
    expect(spy.active.value).toBe('updates')
    page.element.dispatchEvent(new Event('wheel'))

    key.value++
    await nextTick()
    expect(spy.active.value).toBe('appearance')

    await nextTick()
    key.value++
    await nextTick()
    page.unmount()
  })

  // The header pill and the menu dot open /settings#updates.
  it('marks the section named in the address', () => {
    const spy = mountSpy(ref('#updates'))

    expect(spy.active.value).toBe('updates')
  })

  it('follows a change of the address', async () => {
    const hash = ref('')
    const spy = mountSpy(hash)
    expect(spy.active.value).toBe('appearance')

    hash.value = '#editor'
    await nextTick()

    expect(spy.active.value).toBe('editor')
  })

  // «Updates» joins the list when the server has answered.
  it('marks the section named in the address once it is there', async () => {
    const ids = ref(['appearance'])
    const spy = mountSpy(ref('#updates'), () => ids.value)
    expect(spy.active.value).toBe('appearance')

    ids.value = ['appearance', 'updates']
    await nextTick()

    expect(spy.active.value).toBe('updates')
  })

  it('does not mark a late section once the person went elsewhere', async () => {
    const list = document.body.appendChild(document.createElement('div'))
    list.style.overflowY = 'auto'
    list.appendChild(document.createElement('section')).id = 'appearance'
    const ids = ref(['appearance'])
    const spy = mountSpy(ref('#updates'), () => ids.value)

    list.dispatchEvent(new Event('wheel'))
    ids.value = ['appearance', 'updates']
    await nextTick()

    expect(spy.active.value).toBe('appearance')
    list.remove()
  })

  it('ignores an address that names no section', () => {
    expect(mountSpy(ref('#nope')).active.value).toBe('appearance')
  })
})
