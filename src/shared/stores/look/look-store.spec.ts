import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { LOOK_DEFAULT } from './constants'
import { useLookStore } from './look-store'

describe('lookStore', () => {
  beforeEach(() => {
    const items = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => items.get(key) ?? null,
      setItem: (key: string, value: string) => void items.set(key, value)
    })
    delete document.documentElement.dataset.skin
    setActivePinia(createPinia())
  })

  it('shows the default to who never chose, and does not write it down', () => {
    const store = useLookStore()
    store.reloadStoredLook()

    expect(store.look).toBe(LOOK_DEFAULT)
    expect(document.documentElement.dataset.skin).toBe('today')
    expect(localStorage.getItem('look')).toBeNull()
  })

  it.each([
    ['a', 'brand'],
    ['b', 'brand'],
    ['today', 'today']
  ] as const)('keeps the look %s and puts on the skin %s', (look, skin) => {
    useLookStore().setLook(look)

    expect(localStorage.getItem('look')).toBe(look)
    expect(document.documentElement.dataset.skin).toBe(skin)
    // The next start of the app.
    setActivePinia(createPinia())
    expect(useLookStore().look).toBe(look)
  })

  it('takes the default for a look it does not know', () => {
    localStorage.setItem('look', 'z')
    expect(useLookStore().look).toBe(LOOK_DEFAULT)
  })

  it('has nothing to say about a look that is the default everybody knows', () => {
    expect(useLookStore().isNoteDue).toBe(false)
  })

  it('a new look nobody chose has a note, until the first choice', () => {
    const store = useLookStore()
    // As it is once the default is another look.
    store.look = 'a'
    expect(store.isNoteDue).toBe(true)

    store.setLook('a')
    expect(store.isNoteDue).toBe(false)
    // The next start of the app.
    setActivePinia(createPinia())
    expect(useLookStore().isNoteDue).toBe(false)
  })

  it('works with the storage blocked', () => {
    const refuse = () => {
      throw new Error('SecurityError')
    }
    vi.stubGlobal('localStorage', { getItem: refuse, setItem: refuse })
    const store = useLookStore()
    expect(store.look).toBe(LOOK_DEFAULT)

    store.setLook('a')
    expect(store.look).toBe('a')
    expect(document.documentElement.dataset.skin).toBe('brand')
  })

  it('shows a look that came with the synced settings', () => {
    const store = useLookStore()
    localStorage.setItem('look', 'b')
    store.reloadStoredLook()

    expect(store.look).toBe('b')
    expect(document.documentElement.dataset.skin).toBe('brand')
  })
})
