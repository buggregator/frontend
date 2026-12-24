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
