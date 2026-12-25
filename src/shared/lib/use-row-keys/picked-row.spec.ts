import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { expect, it, vi } from 'vitest'
import { defineComponent, ref } from 'vue'
import { useRowKeys } from './use-row-keys'

// The focus is in the preview beside the list: J goes on from the picked row.
it('goes on from the picked row when no row has the focus', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  setActivePinia(createPinia())
  const wrapper = mount(defineComponent({
    setup() {
      const root = ref<HTMLElement | null>(null)
      useRowKeys(root, '.row')
      return { root }
    },
    template: '<div ref="root"><a v-for="i in 4" :id="`r${i}`" :key="i" class="row" href="#" :aria-current="i === 2 ? \'true\' : undefined">{{ i }}</a></div>'
  }), { attachTo: document.body })
  document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'j', bubbles: true, cancelable: true }))
  expect(document.activeElement?.id).toBe('r3')
  wrapper.unmount()
})

it('back from the page of a row: goes on from that row', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  setActivePinia(createPinia())
  window.history.replaceState({ forward: '/traces/3' }, '')
  const wrapper = mount(defineComponent({
    setup() {
      const root = ref<HTMLElement | null>(null)
      useRowKeys(root, '.row')
      return { root }
    },
    template: '<div ref="root"><a v-for="i in 4" :id="`r${i}`" :key="i" class="row" :href="`/traces/${i}`">{{ i }}</a></div>'
  }), { attachTo: document.body })
  document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'j', bubbles: true, cancelable: true }))
  expect(document.activeElement?.id).toBe('r4')
  wrapper.unmount()
  window.history.replaceState(null, '')
})
