import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import SmtpStageStepper from './smtp-stage-stepper.vue'

describe('SmtpStageStepper', () => {
  it('four steps in session order, each says what the server knows', () => {
    const w = mount(SmtpStageStepper, { props: { modelValue: 'rcpt' } })
    const steps = w.findAll('label')
    expect(steps.map((s) => s.find('.smtp-steps__label').text().replace('✓ ', ''))).toEqual(['AUTH', 'MAIL FROM', 'RCPT TO', 'DATA'])
    expect(w.get('[data-test="smtp-stage-rcpt"]').text()).toContain('Sender + this recipient')
    expect(w.get<HTMLInputElement>('[data-test="smtp-stage-rcpt"] input').element.checked).toBe(true)
    expect(w.text()).toContain('Subject and headers come later, at DATA')
  })

  it('picking a step emits it', async () => {
    const w = mount(SmtpStageStepper, { props: { modelValue: 'rcpt' } })
    await w.get('[data-test="smtp-stage-data"] input').setValue(true)
    expect(w.emitted('update:modelValue')).toEqual([['data']])
  })
})
