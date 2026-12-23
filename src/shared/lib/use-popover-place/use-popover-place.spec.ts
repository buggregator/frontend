import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, ref } from 'vue'
import { mockPopoverGeometry, placedAt } from '../../mocks/popover-geometry'
import { usePopoverPlace } from './use-popover-place'

type Options = Parameters<typeof usePopoverPlace>[2]

const place = async (
  anchorLeft: number,
  { win = [1280, 800] as [number, number], width = 288, options = {} as Options, top = 50, height = 400 } = {}
) => {
  mockPopoverGeometry({
    window: win,
    anchor: ['.anchor', { left: anchorLeft, top, width: 28, height: 28 }],
    panel: ['.panel', [width, height]]
  })
  const Host = defineComponent({
    setup() {
      const anchor = ref<HTMLElement | null>(null)
      const panel = ref<HTMLElement | null>(null)
      const style = usePopoverPlace(anchor, panel, options)
      return () => [
        h('button', { ref: anchor, class: 'anchor' }),
        h('div', { ref: panel, class: 'panel', style: style.value })
      ]
    }
  })
  const wrapper = mount(Host, { attachTo: document.body })
  await flushPromises()
  return wrapper.get('.panel').element as HTMLElement
}

describe('usePopoverPlace', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    document.body.innerHTML = ''
  })

  it('opens under its button, to the right when there is room', async () => {
    expect(placedAt(await place(76))).toEqual({ left: 76, top: 84 })
  })

  it('by the right edge it moves left, just enough to stay whole', async () => {
    expect(placedAt(await place(1240)).left).toBe(1280 - 8 - 288)
  })

  it('aligned to the end it still does not leave the left edge', async () => {
    const options: Options = { placement: 'bottom-end' }
    expect(placedAt(await place(600, { options })).left).toBe(600 + 28 - 288)
    document.body.innerHTML = ''
    vi.restoreAllMocks()
    expect(placedAt(await place(76, { options })).left).toBe(8)
  })

  it('says how much height is left under the button', async () => {
    const el = await place(76, { win: [1280, 400] })
    expect(el.style.getPropertyValue('--popover-room')).toBe(`${400 - 84 - 8}px`)
  })

  it('floating: opens upwards when there is no room below', async () => {
    const options: Options = { floating: true }
    const low = await place(76, { options, top: 700 })
    expect(placedAt(low)).toEqual({ left: 76, top: 700 - 6 - 400 })
    expect(low.style.position).toBe('fixed')
    expect(low.style.getPropertyValue('--popover-room')).toBe(`${700 - 6 - 8}px`)
    document.body.innerHTML = ''
    vi.restoreAllMocks()
    expect(placedAt(await place(76, { options })).top).toBe(84)
  })

  // Real size of a cut list: exactly the room below (800 - 584 - 8).
  it('floating: a popover already cut to the room below still opens upwards', async () => {
    const el = await place(76, { options: { floating: true }, top: 550, height: 208 })
    expect(placedAt(el).top).toBe(550 - 6 - 208)
  })

  it('leaves a phone sheet to the styles', async () => {
    vi.stubGlobal('matchMedia', (media: string) => ({
      media,
      matches: media === '(max-width: 639px)',
      addEventListener: () => {},
      removeEventListener: () => {}
    }))
    expect((await place(76, { win: [390, 800] })).getAttribute('style')).toBeNull()
  })
})
