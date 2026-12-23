<script lang="ts" setup>
import { computed } from 'vue'
import type { ProxyRule } from '@/entities/http-dump'
import { conditionText } from '@/entities/mock-server'
import { RuleRow } from '@/shared/ui/rule-row'
import { answerText, answerTone, ruleDelay, ruleTags, targetText } from '../../lib'

// One proxy rule in the list: method, host and path, the answer and the hits.
type Props = {
  rule: ProxyRule
  order: number
  hits?: number
  selected?: boolean
  canMoveUp?: boolean
  canMoveDown?: boolean
}

const props = withDefaults(defineProps<Props>(), { hits: 0 })
const emit = defineEmits<{ edit: []; toggle: []; move: [delta: -1 | 1] }>()

const target = computed(() => targetText(props.rule))
const title = computed(() =>
  [
    `${props.rule.method} ${target.value}`,
    ...(props.rule.conditions ?? []).map(conditionText)
  ].join('\n')
)
</script>

<template>
  <RuleRow
    :order="order"
    :label="rule.name || `${rule.method} ${target}`"
    :name="rule.name"
    :enabled="rule.enabled"
    :read-only="rule.read_only"
    :lead="rule.method"
    :condition="target"
    :any="target === 'any request'"
    :title="title"
    :source="rule.source === 'config' ? 'yaml' : rule.source"
    :delay="ruleDelay(rule)"
    :tags="ruleTags(rule)"
    :answer="answerText(rule)"
    :tone="answerTone(rule)"
    :hits="hits"
    hits-title="Captured requests this rule acted on"
    :selected="selected"
    :can-move-up="canMoveUp"
    :can-move-down="canMoveDown"
    data-test="proxy-rule-row"
    @edit="emit('edit')"
    @toggle="emit('toggle')"
    @move="(delta) => emit('move', delta)"
  />
</template>
