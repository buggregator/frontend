import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useLookStore } from '@/shared/stores'
import { ICONS, IconSvg, showIconSet } from '@/shared/ui'
import { useLookIcons } from './look-icons'

const isBrand = () =>
  mount(IconSvg, { props: { name: 'bell' } }).get('path').attributes('d') !== ICONS.bell[0]

describe('useLookIcons', () => {
  beforeEach(() => {
    const items = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => items.get(key) ?? null,
      setItem: (key: string, value: string) => void items.set(key, value)
    })
    setActivePinia(createPinia())
  })
  afterEach(() => showIconSet('today'))

  it("has the brand icons on before the app is mounted, for a brand look", async () => {
    useLookStore().setLook('a')
    await useLookIcons()
    expect(isBrand()).toBe(true)
  })

  it('does not wait for icons that never come', async () => {
    vi.useFakeTimers()
    vi.resetModules()
    vi.doMock('@/shared/ui/icon-svg', () => ({ showIconSet: () => new Promise(() => {}) }))
    try {
      const fresh = await import('./look-icons')
      const mountApp = vi.fn()
      fresh.useLookIcons().then(mountApp)
      await vi.advanceTimersByTimeAsync(500)
      expect(mountApp).not.toHaveBeenCalled()
      await vi.advanceTimersByTimeAsync(600)
      expect(mountApp).toHaveBeenCalledOnce()
    } finally {
      vi.doUnmock('@/shared/ui/icon-svg')
      vi.useRealTimers()
    }
  })

  it('follows a change of the look', async () => {
    await useLookIcons()
    expect(isBrand()).toBe(false)

    useLookStore().setLook('b')
    await vi.waitFor(() => expect(isBrand()).toBe(true))

    useLookStore().setLook('today')
    await flushPromises()
    expect(isBrand()).toBe(false)
  })
})
