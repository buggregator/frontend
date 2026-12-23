import { computed, ref, watch, type Ref } from 'vue'
import { ApiError } from '../api-request'
import type { RuleApi } from './rule-api'

export type ListedRule = { id: string; enabled: boolean; read_only: boolean }

// loading → ready | error; unsupported: an older server without the route.
export type RuleListState = 'loading' | 'ready' | 'error' | 'unsupported'

/**
 * The enabled rules, for a tab like «Rules · 3 on»: one answer per page load,
 * kept fresh by the rules page. null: not known (an older server, or not
 * loaded yet).
 */
export const createRulesOn = (list: () => Promise<{ enabled: boolean }[]>) => {
  const on = ref<number | null>(null)
  let pending: Promise<void> | null = null

  const load = (): Promise<void> => {
    if (pending) return pending
    if (on.value !== null) return Promise.resolve()
    pending = list()
      .then((rules) => {
        on.value = rules.filter((r) => r.enabled).length
      })
      .catch(() => {
        on.value = null
      })
      .finally(() => {
        pending = null
      })
    return pending
  }

  return { on, load }
}

type Options<Rule, Input> = {
  api: RuleApi<Rule, Input>
  toInput: (rule: Rule) => Input
  // What the server gets: trimmed, without the fields that mean nothing.
  clean: (input: Input) => Input
  on: Ref<number | null>
}

/** A page's rules in match order: yaml rules first, read-only. */
export const useRuleList = <Rule extends ListedRule, Input extends { enabled: boolean }>({
  api,
  toInput,
  clean,
  on
}: Options<Rule, Input>) => {
  const rules = ref([]) as Ref<Rule[]>
  const state = ref<RuleListState>('loading')

  const configRules = computed(() => rules.value.filter((r) => r.read_only))
  const ownRules = computed(() => rules.value.filter((r) => !r.read_only))
  const enabledCount = computed(() => rules.value.filter((r) => r.enabled).length)
  watch(enabledCount, (n) => {
    if (state.value === 'ready') on.value = n
  })

  const load = async () => {
    state.value = 'loading'
    try {
      rules.value = await api.list()
      state.value = 'ready'
      on.value = enabledCount.value
    } catch (e) {
      state.value = e instanceof ApiError && e.unsupported ? 'unsupported' : 'error'
    }
  }

  const save = async (id: string | null, input: Input): Promise<Rule> => {
    const body = clean(input)
    const rule = id ? await api.update(id, body) : await api.create(body)
    rules.value = await api.list()
    return rule
  }

  const remove = async (id: string) => {
    await api.remove(id)
    rules.value = rules.value.filter((r) => r.id !== id)
  }

  const toggle = async (rule: Rule) => {
    if (rule.read_only) return
    const updated = await api.update(rule.id, { ...toInput(rule), enabled: !rule.enabled })
    rules.value = rules.value.map((r) => (r.id === rule.id ? updated : r))
  }

  // One place up (-1) or down (+1) among the editable rules.
  const move = async (id: string, delta: -1 | 1) => {
    const ids = ownRules.value.map((r) => r.id)
    const from = ids.indexOf(id)
    const to = from + delta
    if (from < 0 || to < 0 || to >= ids.length) return
    ids.splice(to, 0, ...ids.splice(from, 1))
    rules.value = await api.reorder(ids)
  }

  return { rules, state, configRules, ownRules, enabledCount, load, save, remove, toggle, move }
}
