import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import RayEvent from '../ray-event/ray-event.vue'
import RayDump from './ray-dump.vue'

describe('RayDump', () => {
  it('a value sent as JSON is a tree, the markup of the dumper stays a dump', () => {
    expect(mount(RayDump, { props: { value: { order: 42 } } }).text()).toMatch(/order[^]*42/)
    expect(mount(RayDump, { props: { value: '<pre class="sf-dump">App\\Order</pre>' } }).text()).toBe('App\\Order')
  })

  it('an event with a payload of JSON shows it', () => {
    const content = { name: 'order.paid', class_based_event: false, event: null, payload: [{ id: 7 }] }
    const text = mount(RayEvent, { props: { content: content as never } }).text()
    expect(text).toContain('id')
    expect(text).not.toContain('[object Object]')
  })
})
