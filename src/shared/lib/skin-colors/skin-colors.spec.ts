import { afterEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick } from 'vue'
import { onSkinChange, paletteColor } from './skin-colors'

const root = document.documentElement

afterEach(() => {
  root.removeAttribute('style')
  root.removeAttribute('class')
  delete root.dataset.skin
})

describe('paletteColor', () => {
  it('gives a canvas the shade as it is now', () => {
    root.style.setProperty('--gray-800', '31 41 55')
    expect(paletteColor('gray-800')).toBe('rgb(31, 41, 55)')
    root.style.setProperty('--gray-800', '21 28 42')
    expect(paletteColor('gray-800', 0.15)).toBe('rgba(21, 28, 42, 0.15)')
  })
})

describe('onSkinChange', () => {
  it('calls when the theme or the skin changes, until its scope ends', async () => {
    const redraw = vi.fn()
    const scope = effectScope()
    scope.run(() => onSkinChange(redraw))
    await nextTick()

    root.dataset.skin = 'brand'
    await nextTick()
    expect(redraw).toHaveBeenCalledTimes(1)

    root.classList.add('dark')
    await nextTick()
    expect(redraw).toHaveBeenCalledTimes(2)

    scope.stop()
    root.dataset.skin = 'today'
    await nextTick()
    expect(redraw).toHaveBeenCalledTimes(2)
  })

  it('stays quiet when the menu writes its own classes', async () => {
    const redraw = vi.fn()
    const scope = effectScope()
    scope.run(() => onSkinChange(redraw))
    await nextTick()

    root.classList.add('sidebar-collapsed')
    await nextTick()
    root.classList.toggle('sidebar-overlay', true)
    await nextTick()
    expect(redraw).not.toHaveBeenCalled()

    root.classList.add('dark')
    root.dataset.skin = 'brand'
    await nextTick()
    expect(redraw).toHaveBeenCalledTimes(1)
    scope.stop()
  })
})
