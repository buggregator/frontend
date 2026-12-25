import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import type { MetricItem } from '../../lib'
import MetricNames from './metric-names.vue'

const item = (service: string, name: string) =>
  ({ id: `${service}/${name}`, service, name, type: 'counter', services: [service] }) as unknown as MetricItem
const items = [item('checkout', 'orders'), item('mailer', 'sent'), item('', 'queue.depth')]

describe('MetricNames', () => {
  it('names every metric under its service and marks the one that is open', () => {
    const wrapper = mount(MetricNames, { props: { items, selectedId: 'mailer/sent' } })
    expect(wrapper.findAll('h2').map((h) => h.text()).sort()).toEqual(['No service', 'checkout', 'mailer'])
    expect(wrapper.findAll('[aria-current]').map((b) => b.attributes('title'))).toEqual(['sent'])
  })

  it('opens a metric, and all of them again', async () => {
    const wrapper = mount(MetricNames, { props: { items, selectedId: '' } })
    expect(wrapper.get('[aria-current]').text()).toContain('All metrics')
    await wrapper.get('button[title="orders"]').trigger('click')
    await wrapper.get('.metric-names__row--all').trigger('click')
    expect(wrapper.emitted('open')).toEqual([['checkout/orders']])
    expect(wrapper.emitted('all')).toHaveLength(1)
  })
})
