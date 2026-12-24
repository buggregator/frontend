import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { StatusPanel } from '.'

describe('StatusPanel action', () => {
  it('an icon before the label only when asked for', () => {
    const add = mount(StatusPanel, { props: { title: 'No rules', actionLabel: 'New rule', actionIcon: 'plus' } })
    expect(add.get('button').text()).toBe('New rule')
    expect(add.find('button [data-icon="plus"]').exists()).toBe(true)
    const retry = mount(StatusPanel, { props: { title: 'Failed', actionLabel: 'Try again' } })
    expect(retry.find('button .icon-svg').exists()).toBe(false)
  })

  it('a compact panel stands over content: no pattern, no mark', () => {
    const page = mount(StatusPanel, { props: { title: 'Failed', tone: 'error' } })
    expect(page.find('.bug-pattern').exists()).toBe(true)
    expect(page.find('[data-icon="plug-off"]').exists()).toBe(true)
    const compact = mount(StatusPanel, { props: { title: 'Failed', tone: 'error', compact: true } })
    expect(compact.find('.bug-pattern').exists()).toBe(false)
    expect(compact.find('[data-icon="plug-off"]').exists()).toBe(false)
  })
})
