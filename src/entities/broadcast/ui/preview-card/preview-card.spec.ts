import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { normalizeBroadcastEvent } from '../../lib'
import { broadcastInvalidJsonMock, broadcastMultiChannelMock } from '../../mocks'
import type { BroadcastEvent } from '../../types'
import PreviewCard from './preview-card.vue'

const render = (event: BroadcastEvent) =>
  mount(PreviewCard, {
    props: { event: normalizeBroadcastEvent(event) },
    global: {
      stubs: {
        // The shared frame (header, pin, delete) has tests of its own.
        PreviewCard: { props: ['title', 'subtitle'], template: '<article><h2>{{ title }}</h2><p>{{ subtitle }}</p><slot /><footer><slot name="facts" /></footer></article>' }
      }
    }
  })

describe('broadcast PreviewCard', () => {
  let warn: ReturnType<typeof vi.spyOn>
  beforeEach(() => {
    setActivePinia(createPinia())
    warn = vi.spyOn(console, 'warn')
  })
  afterEach(() => {
    expect(warn).not.toHaveBeenCalled()
    warn.mockRestore()
  })

  it('shows the event, its first three channels and how many more', () => {
    const wrapper = render(broadcastMultiChannelMock)
    expect(wrapper.find('h2').text()).toBe('OrderShipped')
    expect(wrapper.find('p').text()).toBe('on private-orders.42, private-App.Models.User.7, presence-support.3 and 1 more')
    expect(wrapper.find('.bc-card__data').text()).toContain('"carrier":"UPS"')
    const foot = wrapper.find('footer').text()
    expect(foot).toContain('batch of 2')
    expect(foot).toContain('forwarded: 200, 12 ms')
  })

  it('says what a real server would refuse, with an icon and words', () => {
    const problems = render(broadcastInvalidJsonMock).findAll('.bc-card__problem')
    expect(problems.map((p) => p.classes())).toEqual([
      expect.arrayContaining(['bc-card__problem--error']),
      expect.arrayContaining(['bc-card__problem--warning'])
    ])
    expect(problems[0].text()).toBe('data is not JSON: Laravel Echo cannot parse it')
    expect(problems[0].find('[data-icon="error"]').exists()).toBe(true)
  })

  it('says its size beside the type, and that it is encrypted', () => {
    const { payload } = broadcastMultiChannelMock
    const encrypted = { ...broadcastMultiChannelMock, payload: { ...payload, encrypted: true, size: 184 } }
    expect(normalizeBroadcastEvent(encrypted).labels).toEqual([{ text: 'encrypted', color: 'amber' }, '184 B'])
  })
})
