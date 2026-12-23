<script lang="ts" setup>
import { computed } from 'vue'
import {
  codeTone,
  conditionsSummary,
  conditionText,
  delayText,
  replyText,
  sourceLabel,
  STAGE_SHORT,
  type SmtpRule
} from '@/entities/smtp'
import { RuleRow } from '@/shared/ui/rule-row'

// One SMTP rule in the list (#531, design A): switch, order, stage, the
// condition in mono, name, source, delay, chance, reply code and hits.
type Props = {
  rule: SmtpRule
  order: number
  hits?: number
  selected?: boolean
  canMoveUp?: boolean
  canMoveDown?: boolean
}

const props = withDefaults(defineProps<Props>(), { hits: 0 })

const emit = defineEmits<{
  edit: [rule: SmtpRule]
  toggle: [rule: SmtpRule]
  move: [rule: SmtpRule, delta: -1 | 1]
}>()

const summary = computed(() => conditionsSummary(props.rule.conditions ?? []))
const fullConditions = computed(() => (props.rule.conditions ?? []).map(conditionText).join('\n'))
const label = computed(() => props.rule.name || `${STAGE_SHORT[props.rule.stage]} ${summary.value}`)
const tone = computed(() => codeTone(props.rule.action, props.rule.reply?.code))
const code = computed(() =>
  props.rule.action === 'reply' ? String(props.rule.reply.code) : replyText(props.rule)
)
const tags = computed(() =>
  [
    props.rule.project,
    props.rule.delay_ms ? `⏱ ${delayText(props.rule.delay_ms)}` : '',
    props.rule.probability < 100 ? `${props.rule.probability} %` : ''
  ].filter(Boolean)
)
</script>

<template>
  <RuleRow
    :order="order"
    :label="label"
    :name="rule.name"
    :enabled="rule.enabled"
    :read-only="rule.read_only"
    :lead="STAGE_SHORT[rule.stage]"
    :condition="summary"
    :any="!rule.conditions?.length"
    :title="fullConditions || 'Any mail'"
    :source="sourceLabel(rule.source)"
    :tags="tags"
    :answer="code"
    :tone="tone"
    :hits="hits"
    hits-title="Stored mails this rule answered"
    :selected="selected"
    :can-move-up="canMoveUp"
    :can-move-down="canMoveDown"
    data-test="smtp-rule-row"
    @edit="emit('edit', rule)"
    @toggle="emit('toggle', rule)"
    @move="(delta) => emit('move', rule, delta)"
  />
</template>
