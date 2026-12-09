import { describe, expect, it, vi } from 'vitest'
import { emptyRule } from './smtp-rule'
import { useSmtpRuleEditor } from './use-smtp-rule-editor'
import { SmtpRuleApiError } from './use-smtp-rules'

describe('useSmtpRuleEditor', () => {
  it('a subject condition at RCPT: error at once, Save off, «Switch to DATA» fixes it', async () => {
    const save = vi.fn(() => Promise.resolve())
    const ed = useSmtpRuleEditor(save)
    ed.open({ ...emptyRule(), stage: 'rcpt', conditions: [{ field: 'subject', op: 'contains', value: 'Invoice' }] })
    expect(ed.errors.value['conditions.0']).toMatch(/only at DATA/)
    expect(ed.canSave.value).toBe(false)
    expect(await ed.submit()).toBe(false)
    expect(save).not.toHaveBeenCalled()

    ed.fixStage()
    expect(ed.draft.value?.stage).toBe('data')
    expect(ed.canSave.value).toBe(true)
    expect(await ed.submit()).toBe(true)
    expect(save).toHaveBeenCalledOnce()
  })

  it('a quick code fills the enhanced code and the text', () => {
    const ed = useSmtpRuleEditor(vi.fn())
    ed.open({ ...emptyRule(), action: 'disconnect' })
    ed.pickCode(550)
    expect(ed.draft.value).toMatchObject({ action: 'reply', reply: { code: 550, enhanced: '5.1.1', message: 'User unknown' } })
  })

  it('a new condition takes a field the stage knows', () => {
    const ed = useSmtpRuleEditor(vi.fn())
    ed.open({ ...emptyRule(), stage: 'mail' })
    ed.addCondition()
    expect(ed.draft.value?.conditions[0].field).toBe('from')
    ed.removeCondition(0)
    expect(ed.draft.value?.conditions).toEqual([])
  })

  it('a 422 marks the server’s fields and keeps the draft', async () => {
    const ed = useSmtpRuleEditor(() => Promise.reject(new SmtpRuleApiError('bad', 422, { 'reply.message': 'too long' })))
    ed.open({ ...emptyRule(), name: 'mine' })
    expect(await ed.submit()).toBe(false)
    expect(ed.errors.value['reply.message']).toBe('too long')
    expect(ed.formError.value).toMatch(/changes are kept/)
    expect(ed.draft.value?.name).toBe('mine')
    expect(ed.saving.value).toBe(false)
  })

  it('a network failure says so and keeps the draft', async () => {
    const ed = useSmtpRuleEditor(() => Promise.reject(new SmtpRuleApiError('The server cannot be reached', 0)))
    ed.open(emptyRule())
    await ed.submit()
    expect(ed.formError.value).toMatch(/cannot be reached/)
  })
})
