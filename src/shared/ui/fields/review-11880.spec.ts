import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import type { BarFilter, BarPatch } from './filter-bar'
import FilterBar from './filter-bar/filter-bar.vue'
import NumberField from './number-field.vue'
import PickerField from './picker-field.vue'

// Findings of the review of 4897168c (#11880): each fails there.
beforeAll(() => import('./field-list.vue'))

describe('review #11880', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }))
    setActivePinia(createPinia())
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    document.body.innerHTML = ''
  })

  it('↓ on a field is not seen by the page (the feed moves its selection on it)', async () => {
    const onPage = vi.fn()
    document.addEventListener('keydown', onPage)
    const w = mount(PickerField, {
      props: { label: 'Type', options: [{ value: 'a' }], picked: [] },
      attachTo: document.body
    })
    await w.get('button').trigger('keydown', { key: 'ArrowDown' })
    document.removeEventListener('keydown', onPage)
    expect(onPage).not.toHaveBeenCalled()
  })

  it('«Bring filters back» is not offered once the page has other filters', async () => {
    const f = (id: string, value: string[] = []): BarFilter => ({ id, label: id, kind: 'multi', options: [], value })
    const w = mount(FilterBar, { props: { label: 'events', search: '', filters: [f('type', ['monolog'])] }, attachTo: document.body })
    await w.get('[data-test="filter-reset"]').trigger('click')
    await w.setProps({ filters: [f('type')] })
    await w.setProps({ filters: [f('status')] })
    expect(w.find('[data-test="filter-restore"]').exists()).toBe(false)
  })

  it('Reset leaves the focus in the bar', async () => {
    const filters = ref<BarFilter[]>([{ id: 'a', label: 'a', kind: 'multi', options: [], value: ['x'] }])
    const Page = defineComponent({
      setup: () => () =>
        h(FilterBar, {
          label: 'logs',
          filters: filters.value,
          onApply: (p: BarPatch) => (filters.value = filters.value.map((f) => ({ ...f, ...p.filters[f.id] })))
        })
    })
    const w = mount(Page, { attachTo: document.body })
    const reset = w.get('[data-test="filter-reset"]')
    ;(reset.element as HTMLElement).focus()
    await reset.trigger('click')
    await flushPromises()
    expect(w.element.contains(document.activeElement)).toBe(true)
  })

  it.each(['1.5', '-2', 'abc'])('NumberField: typing «%s» keeps the text', async (text) => {
    const value = ref<number | null>(null)
    const Page = defineComponent({
      setup: () => () => h(NumberField, { label: 'n', modelValue: value.value, 'onUpdate:modelValue': (v: number | null) => (value.value = v) })
    })
    const w = mount(Page, { attachTo: document.body })
    const input = w.get('input').element as HTMLInputElement
    input.focus()
    for (const ch of text) {
      input.value += ch
      input.dispatchEvent(new Event('input'))
      await nextTick()
    }
    expect(input.value).toBe(text)
  })
})
