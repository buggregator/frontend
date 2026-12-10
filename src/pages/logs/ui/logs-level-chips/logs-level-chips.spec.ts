import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import type { LogLevel } from '../../lib'
import LogsLevelChips from './logs-level-chips.vue'

const counts = { trace: 0, debug: 412, info: 1208, warn: 37, error: 11, fatal: 6 }
const render = (modelValue: LogLevel[] = [], c: Record<string, number> | null = counts) =>
  mount(LogsLevelChips, { props: { counts: c, modelValue, 'onUpdate:modelValue': () => {} } })

describe('LogsLevelChips', () => {
  it('shows the six shared levels with counts, all on without a pick', () => {
    const chips = render().findAll('button')
    expect(chips.map((c) => c.attributes('data-level'))).toEqual([
      'trace',
      'debug',
      'info',
      'warn',
      'error',
      'fatal'
    ])
    expect(chips[2].attributes('aria-label')).toBe('Info, 1,208 lines')
    expect(chips[0].text()).toContain('0')
    expect(chips.every((c) => c.attributes('aria-pressed') === 'true')).toBe(true)
  })

  it('turning one off from all picks the rest', async () => {
    const wrapper = render()
    await wrapper.get('[data-level="debug"]').trigger('click')
    expect(wrapper.emitted('update:modelValue')).toEqual([
      [['trace', 'info', 'warn', 'error', 'fatal']]
    ])
  })

  it('turning the last one back on is all again', async () => {
    const wrapper = render(['trace', 'info', 'warn', 'error', 'fatal'])
    expect(wrapper.get('[data-level="debug"]').attributes('aria-pressed')).toBe('false')
    await wrapper.get('[data-level="debug"]').trigger('click')
    expect(wrapper.emitted('update:modelValue')).toEqual([[[]]])
  })

  it('no counts (a server without facets): the chips without numbers', () => {
    const chips = render([], null).findAll('button')
    expect(chips[2].attributes('aria-label')).toBe('Info')
    expect(chips[2].find('.level-chips__count').exists()).toBe(false)
  })
})
