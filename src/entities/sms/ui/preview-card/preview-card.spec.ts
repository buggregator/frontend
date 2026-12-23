import { mount, RouterLinkStub } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { normalizeSmsEvent } from '../../lib/normalize-sms-event'
import type { SmsPayload } from '../../types'
import PreviewCard from './preview-card.vue'

const card = (payload: Partial<SmsPayload>) =>
  mount(PreviewCard, {
    props: {
      event: normalizeSmsEvent({
        uuid: 'id-1',
        type: 'sms',
        project: null,
        timestamp: 1700000000,
        payload: { from: 'AcmeBank', to: '+4175550102', message: '', gateway: 'plivo', ...payload }
      })
    },
    global: { stubs: { RouterLink: RouterLinkStub } }
  })

const labels = (payload: Partial<SmsPayload>) => card(payload).findAll('.sms-body__label').map((l) => l.text())

describe('SMS PreviewCard', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('is a notification with its facts, and opens the SMS', () => {
    const wrapper = card({ message: 'Your code is 4417, see https://a.example' })
    expect(wrapper.find('.sms-body').text()).toContain('AcmeBank')
    expect(wrapper.find('.sms-body').text()).toContain('+4175550102')
    expect(wrapper.findAllComponents(RouterLinkStub).map((l) => l.props('to'))).toContain('/sms/id-1')
  })

  it('labels the code, the parts and the links', () => {
    expect(labels({ message: 'Your code is 4417, see https://a.example' })).toEqual(['4417', '1 part', '1 link'])
    expect(labels({ message: 'я'.repeat(80) })).toEqual(['2 parts, Unicode'])
  })

  it('labels what is wrong', () => {
    expect(labels({ warnings: ['Body'] })).toEqual(['Missing: Body'])
    expect(labels({ message: 'Hi {{ name }}' })).toEqual(['Not filled: {{ name }}', '1 part'])
    expect(card({ from: '' }).text()).toContain('No sender')
    expect(card({ from: '' }).text()).toContain('No text')
  })
})
