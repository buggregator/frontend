import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick, ref, type EffectScope } from 'vue'
import { useEdgeFades } from './use-edge-fades'

const FADE_START = 'transparent, #000 24px'
const FADE_END = '#000 calc(100% - 24px), transparent'

describe('useEdgeFades', () => {
  let scope: EffectScope
  let resized: () => void

  beforeEach(() => {
    scope = effectScope()
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: () => void) {
          resized = callback
        }
        observe() {}
        disconnect() {}
      }
    )
  })

  afterEach(() => {
    scope.stop()
    vi.unstubAllGlobals()
  })

  const setup = (scrollWidth: number) => {
    const el = document.createElement('div')
    const size = { scrollWidth }
    Object.defineProperty(el, 'clientWidth', { value: 100 })
    Object.defineProperty(el, 'scrollWidth', { get: () => size.scrollWidth })
    const content = ref('a')
    const { fadeStyle } = scope.run(() => useEdgeFades(ref(el), content))!
    resized()
    const scrollTo = (left: number) => {
      el.scrollLeft = left
      el.dispatchEvent(new Event('scroll'))
    }
    return { size, content, scrollTo, mask: () => fadeStyle.value?.maskImage ?? '' }
  }

  it('no fade when everything fits', () => {
    expect(setup(100).mask()).toBe('')
  })

  it('fades the side where more hides, as it scrolls', () => {
    const { mask, scrollTo } = setup(300)
    expect(mask()).toContain(FADE_END)
    expect(mask()).not.toContain(FADE_START)

    scrollTo(100)
    expect(mask()).toContain(FADE_START)
    expect(mask()).toContain(FADE_END)

    scrollTo(200)
    expect(mask()).toContain(FADE_START)
    expect(mask()).not.toContain(FADE_END)
  })

  it('looks again when the content changes and the box does not', async () => {
    const { mask, size, content } = setup(100)
    size.scrollWidth = 300
    content.value = 'longer'
    await nextTick()
    expect(mask()).toContain(FADE_END)
  })
})
