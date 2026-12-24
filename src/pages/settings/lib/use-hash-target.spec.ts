import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { useHashTarget } from './use-hash-target'

describe('useHashTarget', () => {
  let grow: () => void
  const shown: string[] = []

  beforeEach(() => {
    shown.length = 0
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: () => void) {
          grow = callback
        }
        observe() {}
        disconnect() {}
      }
    )
    Element.prototype.scrollIntoView = function () {
      shown.push(this.id)
    }
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    document.body.innerHTML = ''
  })

  const mountPage = (hash: ReturnType<typeof ref<string>>) =>
    mount(
      defineComponent({
        setup() {
          const content = ref<HTMLElement | null>(null)
          useHashTarget(() => hash.value ?? '', content)
          return () => h('div', { ref: content }, [h('section', { id: 'editor' }), h('section', { id: 'updates' })])
        }
      }),
      { attachTo: document.body }
    )

  it('keeps the section of the link in view while the page grows', async () => {
    mountPage(ref('#updates'))
    await nextTick()
    shown.length = 0

    grow()

    expect(shown).toEqual(['updates'])
  })

  it.each(['wheel', 'pointerdown', 'keydown'])('lets go on the first %s of the person', async (event) => {
    mountPage(ref('#updates'))
    await nextTick()
    shown.length = 0

    document.body.dispatchEvent(new Event(event, { bubbles: true }))
    grow()

    expect(shown).toEqual([])
  })

  it('goes to another section when the address changes', async () => {
    const hash = ref('#updates')
    mountPage(hash)
    await nextTick()
    shown.length = 0

    hash.value = '#editor'
    await nextTick()
    await nextTick()

    expect(shown).toEqual(['editor'])
  })

  it('moves nothing without a section in the address', async () => {
    mountPage(ref(''))
    await nextTick()
    grow()

    expect(shown).toEqual([])
  })
})
