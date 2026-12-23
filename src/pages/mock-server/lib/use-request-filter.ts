import { computed, ref } from 'vue'
import type { MockRequestEvent, MockRule } from '@/entities/mock-server'
import type { BarFilter, BarPatch } from '@/shared/ui/fields/filter-bar'

type Source = {
  rules: () => MockRule[]
  requests: () => MockRequestEvent[]
  noMatchCount: () => number
  // «#2 GET /users».
  ruleLabel: (id: string) => string | undefined
  hits: (id: string) => number | undefined
}

// Which captured requests the page shows: those of one rule, or those no rule
// answered. Never both: a request of a rule has a match.
export const useRequestFilter = (source: Source) => {
  const ruleId = ref<string | null>(null)
  const onlyNoMatch = ref(false)

  const setRule = (id: string | null) => {
    ruleId.value = id
    if (id) onlyNoMatch.value = false
  }

  const visible = computed(() =>
    source
      .requests()
      .filter(
        ({ payload: { mock } }) =>
          (!ruleId.value || mock.rule_id === ruleId.value) && (!onlyNoMatch.value || !mock.matched)
      )
  )

  const filters = computed<BarFilter[]>(() => [
    {
      id: 'match',
      label: 'Show',
      kind: 'source',
      allCount: source.requests().length,
      options: [{ value: 'none', label: 'No match', count: source.noMatchCount() }],
      value: onlyNoMatch.value ? ['none'] : []
    },
    {
      id: 'rule',
      label: 'Rule',
      kind: 'select',
      options: source.rules().map((rule) => ({
        value: rule.id,
        label: source.ruleLabel(rule.id),
        count: source.hits(rule.id)
      })),
      value: ruleId.value ? [ruleId.value] : []
    }
  ])

  const apply = ({ filters: changed }: BarPatch) => {
    if (changed.rule) setRule(changed.rule.value[0] ?? null)
    if (changed.match) {
      onlyNoMatch.value = changed.match.value.length > 0
      if (onlyNoMatch.value) ruleId.value = null
    }
  }

  return { ruleId, setRule, visible, filters, apply }
}
