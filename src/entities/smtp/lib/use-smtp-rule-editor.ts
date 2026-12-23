import { computed } from 'vue'
import { useRuleDraft } from '@/shared/lib/rules'
import type { SmtpRuleCondition, SmtpRuleErrors, SmtpRuleInput, SmtpStage } from '../types'
import { fieldStageError, neededStage, QUICK_CODES, validateRule } from './smtp-rule'

// The SMTP rule editor's state (#531): the draft, its errors (the form's own
// checks first, then the server's 422), and the moves the form offers.
export const useSmtpRuleEditor = (save: (input: SmtpRuleInput) => Promise<unknown>) => {
  const { draft, errors, formError, saving, open, submit } = useRuleDraft<SmtpRuleInput>({ save, validate: validateRule })

  // A condition on the wrong stage is said at once, and Save stays off until
  // it is fixed (design A, states).
  const stageErrors = computed(() =>
    Object.fromEntries(
      (draft.value?.conditions ?? [])
        .map((c, i) => [`conditions.${i}`, draft.value ? fieldStageError(c.field, draft.value.stage) : ''] as const)
        .filter(([, msg]) => msg)
    )
  )
  const shownErrors = computed<SmtpRuleErrors>(() => ({ ...errors.value, ...stageErrors.value }))
  const canSave = computed(() => !!draft.value && !saving.value && Object.keys(stageErrors.value).length === 0)

  const close = () => open(null)

  const setStage = (stage: SmtpStage) => {
    if (draft.value) draft.value.stage = stage
  }

  /** «Switch to DATA»: the stage every condition can be checked at. */
  const fixStage = () => {
    if (!draft.value) return
    draft.value.stage = neededStage(draft.value.conditions)
  }

  const pickCode = (code: number) => {
    if (!draft.value) return
    const quick = QUICK_CODES.find((q) => q.code === code)
    draft.value.action = 'reply'
    draft.value.reply = quick ? { ...quick } : { ...draft.value.reply, code }
  }

  const addCondition = () => {
    if (!draft.value) return
    // The first field the stage knows: the recipient at RCPT, the sender at MAIL…
    const field: SmtpRuleCondition['field'] =
      draft.value.stage === 'mail' ? 'from' : draft.value.stage === 'data' ? 'subject' : 'to'
    draft.value.conditions.push({ field, op: field === 'subject' ? 'contains' : 'equals', value: '' })
  }

  const removeCondition = (index: number) => {
    draft.value?.conditions.splice(index, 1)
  }

  return {
    draft,
    errors: shownErrors,
    formError,
    saving,
    canSave,
    open,
    close,
    setStage,
    fixStage,
    pickCode,
    addCondition,
    removeCondition,
    submit
  }
}
