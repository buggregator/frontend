import { readFileSync } from 'node:fs'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LOOKS, useLookStore, useSettingsStore } from '@/shared/stores'

// index.html sets the theme and the skin before the app has loaded. It cannot
// import the stores, so this test keeps the two equal: else the page flashes.
const script = readFileSync('index.html', 'utf8').match(/<script>([\s\S]*?)<\/script>/)![1]

const htmlState = () => ({
  isDark: document.documentElement.classList.contains('dark'),
  skin: document.documentElement.dataset.skin
})
const clear = () => {
  document.documentElement.className = ''
  delete document.documentElement.dataset.skin
}

const setup = (stored: Record<string, string>, prefersDark: boolean) => {
  vi.stubGlobal('localStorage', { getItem: (key: string) => stored[key] ?? null, setItem: () => {} })
  vi.stubGlobal('matchMedia', () => ({ matches: prefersDark }))
}

const cases = [undefined, 'unknown', ...LOOKS].flatMap((look) =>
  [undefined, 'light', 'dark', 'system'].flatMap((theme) =>
    [true, false].map((prefersDark) => ({ look, theme, prefersDark }))
  )
)

describe('first paint', () => {
  beforeEach(() => {
    clear()
    setActivePinia(createPinia())
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    clear()
  })

  it.each(cases)('is what the app shows: look $look, theme $theme, dark system $prefersDark', ({ look, theme, prefersDark }) => {
    setup({ ...(look && { look }), ...(theme && { theme }) }, prefersDark)

    new Function(script)()
    const first = htmlState()

    clear()
    useSettingsStore()
    useLookStore().reloadStoredLook()

    expect(first).toEqual(htmlState())
    expect(first.skin).toBeTruthy()
  })

  it('still paints with the storage blocked', () => {
    vi.stubGlobal('localStorage', { getItem: () => { throw new Error('SecurityError') } })
    vi.stubGlobal('matchMedia', () => ({ matches: true }))

    new Function(script)()

    expect(htmlState()).toEqual({ isDark: true, skin: 'today' })
  })
})
