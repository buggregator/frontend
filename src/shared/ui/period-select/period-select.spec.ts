import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { useEventsStore } from '../../stores'
import PeriodSelect from './period-select.vue'

// The list of a field is a chunk of its own, fetched before the click.
beforeAll(() => import('../fields/field-list.vue'))

describe('PeriodSelect', () => {
  beforeEach(() => setActivePinia(createPinia()))

  const pick = async (wrapper: ReturnType<typeof mount>, value: string) => {
    await wrapper.get('button').trigger('click')
    await flushPromises()
    await wrapper.get(`[data-value="${value}"]`).trigger('click')
  }

  it('sets the feed period without a model', async () => {
    const wrapper = mount(PeriodSelect)
    await pick(wrapper, '3h')
    expect(useEventsStore().period).toBe('3h')
  })

  it('with a model shows it and emits the pick, the feed period stays', async () => {
    const store = useEventsStore()
    const before = store.period
    const wrapper = mount(PeriodSelect, { props: { modelValue: '1h' } })
    expect(wrapper.get('button').attributes('aria-label')).toBe('Period: Last hour')

    await pick(wrapper, '24h')
    expect(wrapper.emitted('update:modelValue')).toEqual([['24h']])
    expect(store.period).toBe(before)
  })
})
