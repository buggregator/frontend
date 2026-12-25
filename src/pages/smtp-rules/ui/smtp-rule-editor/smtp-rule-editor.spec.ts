import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { emptyRule, type SmtpRuleInput } from '@/entities/smtp'
import type { ServerEvent } from '@/shared/types'
import SmtpRuleEditor from './smtp-rule-editor.vue'

const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:p(.*)', component: { template: '<div/>' } }] })

const mail = (uuid: string, to: string): ServerEvent<unknown> => ({
  uuid, type: 'smtp', project: null, timestamp: 1765300000, payload: { subject: 's', from: [{ email: 'o@shop' }], to: [{ email: to }] }
})
const events = [mail('1', 'sam@full.example.com'), mail('2', 'a@x'), mail('3', 'kim@full.example.com')]

const mountEditor = (initial: SmtpRuleInput, extra: Record<string, unknown> = {}) => {
  const save = vi.fn(() => Promise.resolve())
  const w = mount(SmtpRuleEditor, {
    props: { initial, title: 'Edit rule #2', events, save, existing: true, ...extra },
    global: { plugins: [router] }
  })
  return { w, save }
}

describe('SmtpRuleEditor', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('would match N of the stored mails, live while editing', async () => {
    const { w } = mountEditor({ ...emptyRule(), conditions: [{ field: 'to', op: 'equals', value: '*@full.example.com' }] })
    expect(w.get('[data-test="smtp-rule-check"]').text()).toContain('On the last 3 mails: 2 of 3 would be refused')
    await w.get('input[aria-label="Condition 1: value"]').setValue('a@x')
    expect(w.get('[data-test="smtp-rule-check"]').text()).toContain('1 of 3 would be refused')
  })

  // Review of #542: the title must not promise more than the rule does.
  it('a rule that fires sometimes, or takes the whole mail, says so', () => {
    const said = (rule: Partial<SmtpRuleInput>) =>
      mountEditor({ ...emptyRule(), ...rule }).w.get('[data-test="smtp-rule-check"]').text()
    expect(said({ probability: 30 })).toContain('On the last 3 mails: 3 of 3 match, about 30 % of them would be refused')
    expect(said({ stage: 'rcpt', action: 'reply' })).toContain('only the matching recipients are refused')
    expect(said({ stage: 'rcpt', action: 'disconnect' })).not.toContain('are refused')
    expect(said({ stage: 'rcpt', action: 'accept' })).not.toContain('are refused')
  })

  it.each([Number.NaN, 0, 150])('«How often» %s is no share: only the match is told', (probability) => {
    const text = mountEditor({ ...emptyRule(), probability }).w.get('[data-test="smtp-rule-check"]').text()
    expect(text).toContain('On the last 3 mails: 3 of 3 match')
    expect(text).not.toContain('%')
    expect(text).not.toContain('would be')
  })

  // #12616, as drawn.
  it('asks when, then the name, then the answer; what the app will see comes last', () => {
    const { w } = mountEditor(emptyRule())
    const text = w.get('fieldset').text()
    const at = ['At which step of the talk', 'Name', 'Conditions', 'Refuse', 'How often', 'What your app will see'].map((said) => text.indexOf(said))
    expect(at.every((n) => n >= 0)).toBe(true)
    expect(at).toEqual([...at].sort((a, b) => a - b))
  })

  it('a subject condition at RCPT: marked, explained, Save off; «Switch to DATA» fixes it', async () => {
    const { w, save } = mountEditor({ ...emptyRule(), stage: 'rcpt', conditions: [{ field: 'subject', op: 'contains', value: 'Invoice' }] })
    const error = w.get('[role="alert"].rule-field__error')
    expect(error.text()).toContain('Subject is known only at DATA')
    expect(w.get('button[aria-label^="Condition 1: field"]').attributes('aria-invalid')).toBe('true')
    expect(w.get('[data-test="smtp-rule-save"]').attributes('disabled')).toBeDefined()

    await w.get('[data-test="smtp-fix-stage"]').trigger('click')
    expect(w.get<HTMLInputElement>('[data-test="smtp-stage-data"] input').element.checked).toBe(true)
    expect(w.find('[data-test="smtp-fix-stage"]').exists()).toBe(false)
    await w.get('form').trigger('submit')
    await flushPromises()
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ stage: 'data' }))
    expect(w.emitted('saved')).toHaveLength(1)
  })

  it('a bad code is shown on the field and nothing is sent', async () => {
    const { w, save } = mountEditor(emptyRule())
    await w.get('input[inputmode="numeric"]').setValue('250')
    await w.get('form').trigger('submit')
    await flushPromises()
    expect(save).not.toHaveBeenCalled()
    expect(w.text()).toContain('A 4xx (try later) or 5xx (permanent) SMTP code.')
  })

  it('quick codes fill the reply; the client sees it in the dialogue', async () => {
    const { w } = mountEditor({ ...emptyRule(), delay_ms: 2000 })
    const chip = w.findAll('button').find((c) => c.text() === '550')!
    await chip.trigger('click')
    await vi.dynamicImportSettled()
    await flushPromises()
    expect((w.get('input[placeholder="4.2.2"]').element as HTMLInputElement).value).toBe('5.1.1')
    expect(w.get('[data-test="smtp-talk"] .smtp-talk__line--hit').text()).toContain('(waits 2 s) 550 5.1.1 User unknown')
  })

  it('made from a mail: the banner and the prefilled sender and recipient', () => {
    const { w } = mountEditor(
      { ...emptyRule(), conditions: [{ field: 'from', op: 'equals', value: 'orders@shop' }, { field: 'to', op: 'equals', value: 'kim@full' }] },
      { madeFrom: 'Order shipped', existing: false }
    )
    expect(w.get('[data-test="smtp-made-from"]').text()).toContain('Order shipped')
    expect((w.get('input[aria-label="Condition 2: value"]').element as HTMLInputElement).value).toBe('kim@full')
    expect(w.get('[data-test="smtp-rule-save"]').text()).toBe('Create rule')
  })

  it('a yaml rule: every field read-only, Duplicate offered, no Save', async () => {
    const { w } = mountEditor(emptyRule(), { readOnly: true })
    expect(w.get('fieldset.rule-editor__body').attributes('disabled')).toBeDefined()
    expect(w.find('[data-test="smtp-rule-save"]').exists()).toBe(false)
    await w.findAll('button').find((b) => b.text() === 'Duplicate as new rule')!.trigger('click')
    expect(w.emitted('duplicate')).toHaveLength(1)
  })
})
