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
})
