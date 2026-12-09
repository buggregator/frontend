import { computed, ref, watch } from 'vue'
import type { SmtpRuleCondition, SmtpRuleErrors, SmtpRuleInput, SmtpStage } from '../types'
import { fieldStageError, neededStage, QUICK_CODES, validateRule } from './smtp-rule'
import { SmtpRuleApiError } from './use-smtp-rules'

// The SMTP rule editor's state (#531): the draft, its errors (the form's own
// checks first, then the server's 422), and the moves the form offers.
export const useSmtpRuleEditor = (save: (input: SmtpRuleInput) => Promise<unknown>) => {
  const draft = ref<SmtpRuleInput | null>(null)
  const errors = ref<SmtpRuleErrors>({})
  const formError = ref('')
  const saving = ref(false)

  // Errors show live: a condition on the wrong stage is said at once, and
  // Save stays off until it is fixed (design A, states).
  const liveErrors = computed<SmtpRuleErrors>(() => (draft.value ? validateRule(draft.value) : {}))
  const stageErrors = computed(() =>
    Object.fromEntries(
      (draft.value?.conditions ?? [])
        .map((c, i) => [`conditions.${i}`, draft.value ? fieldStageError(c.field, draft.value.stage) : ''] as const)
        .filter(([, msg]) => msg)
    )
  )
  const shownErrors = computed<SmtpRuleErrors>(() => ({ ...errors.value, ...stageErrors.value }))
  const canSave = computed(() => !!draft.value && !saving.value && Object.keys(stageErrors.value).length === 0)

  const open = (input: SmtpRuleInput) => {
    draft.value = input
    errors.value = {}
    formError.value = ''
  }

  const close = () => {
    draft.value = null
    errors.value = {}
    formError.value = ''
  }

  // Once shown, an error follows the draft, so it goes away when fixed.
  watch(
    draft,
    () => {
      if (Object.keys(errors.value).length) errors.value = { ...liveErrors.value }
    },
    { deep: true }
  )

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

  /** Validates, saves; false when it did not. The draft stays on any error. */
  const submit = async (): Promise<boolean> => {
    if (!draft.value || saving.value) return false
    errors.value = { ...liveErrors.value }
    formError.value = ''
    if (Object.keys(errors.value).length) return false

    saving.value = true
    try {
      await save(draft.value)
      return true
    } catch (e) {
      if (e instanceof SmtpRuleApiError && e.status === 422) {
        errors.value = e.fields
        formError.value = 'The server refused the rule. Fix the marked fields and save again: your changes are kept.'
      } else if (e instanceof SmtpRuleApiError && e.status === 409) {
        formError.value = 'This rule comes from buggregator.yaml and cannot be changed here.'
      } else {
        formError.value = `${e instanceof Error ? e.message : 'Request failed'}. Your changes are kept; try again.`
      }
      return false
    } finally {
      saving.value = false
    }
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
