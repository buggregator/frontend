import { enableAutoUnmount, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, ref } from 'vue'
import { useSettingsStore } from '../../stores'
import { useRowKeys } from './use-row-keys'

enableAutoUnmount(afterEach)

const onMove = vi.fn()
const List = defineComponent({
  setup() {
    const root = ref<HTMLElement | null>(null)
    useRowKeys(root, '.row', onMove)
    return { root }
  },
  template: '<input id="field"><div ref="root"><a v-for="i in 3" :id="`r${i}`" class="row" href="#">{{ i }}</a></div>'
})
const press = (key: string) =>
  (document.activeElement ?? document.body).dispatchEvent(
    new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
  )
const focused = () => document.activeElement?.id

describe('useRowKeys', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    setActivePinia(createPinia())
    onMove.mockClear()
    mount(List, { attachTo: document.body })
  })
  afterEach(() => {
    document.body.innerHTML = ''
    vi.unstubAllGlobals()
  })

  it('J and K move the focus along the rows and stop at the ends', () => {
    const seen = ['j', 'j', 'ArrowDown', 'j', 'k', 'ArrowUp', 'k'].map((key) => {
      press(key)
      return focused()
    })
    expect(seen).toEqual(['r1', 'r2', 'r3', 'r3', 'r2', 'r1', 'r1'])
    expect(onMove).toHaveBeenCalledTimes(7)
  })

  it('leaves a text field alone, and does nothing with single keys off', () => {
    document.getElementById('field')!.focus()
    press('j')
    expect(focused()).toBe('field')
    ;(document.activeElement as HTMLElement).blur()
    useSettingsStore().isSingleKeyShortcutsEnabled = false
    press('j')
    expect(onMove).not.toHaveBeenCalled()
  })
})
