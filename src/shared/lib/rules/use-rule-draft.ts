import { computed, ref, watch, type Ref } from 'vue'
import { RuleApiError, type RuleErrors } from './rule-api'

type Options<Input> = {
  save: (input: Input) => Promise<unknown>
  validate: (input: Input) => RuleErrors
}

/**
 * The state of a rule form: the draft, its errors (the form's own checks
 * first, then the server's 422) and the save. The draft stays on any error.
 */
export const useRuleDraft = <Input>({ save, validate }: Options<Input>) => {
  const draft = ref(null) as Ref<Input | null>
  const errors = ref<RuleErrors>({})
  const formError = ref('')
  const saving = ref(false)

  const liveErrors = computed<RuleErrors>(() => (draft.value ? validate(draft.value) : {}))

  const open = (input: Input | null) => {
    draft.value = input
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

  const refused = (e: unknown) => {
    if (e instanceof RuleApiError && e.status === 422) {
      errors.value = e.fields
      formError.value = 'The server refused the rule. Fix the marked fields and save again: your changes are kept.'
    } else if (e instanceof RuleApiError && e.status === 409) {
      formError.value = 'This rule comes from buggregator.yaml and cannot be changed here.'
    } else {
      formError.value = `${e instanceof Error ? e.message : 'Request failed'}. Your changes are kept; try again.`
    }
  }

  /** Validates, saves; false when it did not. */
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
      refused(e)
      return false
    } finally {
      saving.value = false
    }
  }

  return { draft, errors, formError, saving, open, submit }
}
