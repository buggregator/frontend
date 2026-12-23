import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import SmtpInsights from './smtp-insights.vue'

describe('SmtpInsights', () => {
  it('the severity of a finding is a word, not only an icon and a colour', async () => {
    const wrapper = mount(SmtpInsights, {
      props: {
        groups: [{ title: 'Headers', findings: [{ title: 'No Message-ID', severity: 'warning' as const }] }]
      }
    })
    await wrapper.get('button').trigger('click')

    expect(wrapper.get('.insights__finding').text()).toContain('warning: No Message-ID')
  })
})
