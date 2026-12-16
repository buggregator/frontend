import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import PreviewCardHeader from './preview-card-header.vue'

const props = { eventType: 'monolog', eventId: 'ev1', labels: [], isOpen: true, isLocked: false, isVisibleControls: true }

describe('PreviewCardHeader: live marker (frontend#416)', () => {
  it('marks an event the server updates in place and names its key', () => {
    const wrapper = mount(PreviewCardHeader, { props: { ...props, replaceKey: 'health' } as never, global: { stubs: { RouterLink: true } } })
    const live = wrapper.get('[data-test="live-marker"]')
    expect(live.text()).toBe('live')
    expect(live.attributes('title')).toContain('health')
  })

  it('has no marker without a replace key', () => {
    const wrapper = mount(PreviewCardHeader, { props: props as never, global: { stubs: { RouterLink: true } } })
    expect(wrapper.find('[data-test="live-marker"]').exists()).toBe(false)
  })
})

describe('PreviewCardHeader: project name', () => {
  it('names the project when it is given, and nothing otherwise', () => {
    const global = { stubs: { RouterLink: true } }
    const named = mount(PreviewCardHeader, { props: { ...props, projectName: 'Shop API' } as never, global })
    expect(named.get('[data-test="project-name"]').text()).toBe('Shop API')

    const plain = mount(PreviewCardHeader, { props: props as never, global })
    expect(plain.find('[data-test="project-name"]').exists()).toBe(false)
  })
})
