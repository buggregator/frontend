import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, ref, type Ref } from 'vue'
import { useKeyboardNav } from './use-keyboard-nav'

const press = (key: string) => document.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
let focused: Ref<string | null>
const ids = ref<string[]>([])
const deleted: string[] = []
let isKept = false
let wrapper: ReturnType<typeof mount>
beforeEach(() => {
  const m = new Map<string, string>()
  vi.stubGlobal('localStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k), clear: () => m.clear() })
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  setActivePinia(createPinia())
  vi.useFakeTimers()
  ids.value = [...'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ']
  deleted.length = 0
  isKept = false
  wrapper = mount(defineComponent({ setup() {
    focused = useKeyboardNav(ids, { scrollToId: () => {}, onDelete: (id) => { if (isKept) return; if (ids.value.includes(id)) deleted.push(id); ids.value = ids.value.filter((x) => x !== id) } }).focusedId
    return () => h('div')
  } }), { attachTo: document.body })
})
afterEach(() => { wrapper.unmount(); vi.useRealTimers(); vi.unstubAllGlobals() })

it('X pressed twice quickly keeps the place in the list', () => {
  press('j'); press('j'); press('j'); press('j')
  expect(focused.value).toBe('d')
  press('x'); vi.advanceTimersByTime(150); press('x'); vi.advanceTimersByTime(1000)
  expect(deleted).toEqual(['d'])
  expect(focused.value).toBe('e')
})
it('X held down never deletes an event above the chosen one', () => {
  press('j'); press('j'); press('j'); press('j')
  press('x'); vi.advanceTimersByTime(500)
  for (let i = 0; i < 30; i++) { press('x'); vi.advanceTimersByTime(33) }
  vi.advanceTimersByTime(1000)
  expect(deleted.filter((id) => 'abc'.includes(id))).toEqual([])
})
it('two X after new events came above', () => {
  press('j'); press('j'); press('j'); press('j')
  ids.value = ['1', '2', '3', '4', '5', ...ids.value]
  press('x'); vi.advanceTimersByTime(150); press('x'); vi.advanceTimersByTime(1000)
  expect(deleted).toEqual(['d'])
  expect(focused.value).toBe('e')
})

describe('X pressed twice on an event that is not deleted, a favorite, stays on it', () => {
  const chosen = () => {
    ids.value = ['a', 'b', 'c']
    press('j'); press('j'); press('j')
    isKept = true
    press('x')
  }
  const again = () => {
    vi.advanceTimersByTime(1000)
    expect(focused.value).toBe('c')
    isKept = false
    press('x')
    expect(deleted).toEqual(['c'])
  }
  it('the last one of the list', () => {
    chosen()
    again()
  })
  it('while new events come above it', () => {
    chosen()
    ids.value = ['1', ...ids.value, 'd']
    again()
  })
})

it('a favorite that a search hides later does not take the focus from the field', async () => {
  isKept = true
  press('j'); press('j'); press('x')
  await vi.advanceTimersByTimeAsync(5000)
  const field = document.body.appendChild(document.createElement('input'))
  field.focus()
  ids.value = ['e', 'f']
  await vi.advanceTimersByTimeAsync(1000)
  expect(focused.value).toBe('b')
  expect(document.activeElement).toBe(field)
  field.remove()
})
it('the next one is marked, but a field the person has gone to keeps the focus', async () => {
  const card = document.body.appendChild(document.createElement('div'))
  card.id = 'b'; card.tabIndex = -1
  const field = document.body.appendChild(document.createElement('input'))
  press('j'); press('x'); field.focus()
  await vi.advanceTimersByTimeAsync(1000)
  expect(focused.value).toBe('b')
  expect(document.activeElement).toBe(field)
  card.remove(); field.remove()
})
it.each([['j', 'd'], ['k', 'b']])('events came above, X and at once %s: goes to %s', (key, to) => {
  press('j'); press('j'); press('j')
  ids.value = ['1', '2', '3', '4', '5', ...ids.value]
  press('x'); vi.advanceTimersByTime(100); press(key)
  expect(focused.value).toBe(to)
})
it('X on the last row and at once K goes to the one above, X deletes that one', () => {
  ids.value = [...'abcde']
  for (let i = 0; i < 5; i++) press('j')
  press('x'); vi.advanceTimersByTime(100); press('k')
  expect(focused.value).toBe('d')
  press('x')
  expect(deleted).toEqual(['e', 'd'])
})
