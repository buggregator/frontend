import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import SmtpInsights from './smtp-insights.vue'

describe('SmtpInsights', () => {
  it('the severity of a finding is a word, not only an icon and a colour', () => {
    const wrapper = mount(SmtpInsights, {
      props: {
        groups: [{ title: 'Headers', findings: [{ title: 'No Message-ID', severity: 'warning' as const }] }]
      }
    })
    expect(wrapper.get('button').attributes('aria-expanded')).toBe('true')
    expect(wrapper.get('.insights__finding').text()).toContain('warning: No Message-ID')
  })
})
