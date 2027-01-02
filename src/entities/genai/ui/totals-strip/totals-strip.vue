<script lang="ts" setup>
import { computed } from 'vue'
import { countOf, numberText } from '@/shared/lib/formats/count-text'
import { type Fact, FactLine } from '@/shared/ui'
import { formatCost, formatMs, formatTokenSums } from '../../lib'
import type { GenAIPercentiles, GenAITotals } from '../../types'

// The totals of the chats on screen, in one line. What a sum leaves out (calls
// without a price or token counts) stands next to it. Default slot: a control.
const props = defineProps<{ total: GenAITotals }>()

const range = (p: GenAIPercentiles) => `${formatMs(p.p50)}, p95 ${formatMs(p.p95)}`

const facts = computed<Fact[]>(() => {
  const t = props.total
  const failed = t.errors ? `${numberText(t.errors)}, ${Math.round((100 * t.errors) / t.calls)}%` : ''
  const noTokens = t.untokened_calls ? `, ${t.untokened_calls} not reported` : ''
  const noPrice = t.unpriced_calls ? `, ${countOf(t.unpriced_calls, 'call')} without price` : ''
  return [
    { label: 'Chats', value: numberText(t.chats) },
    { label: 'Calls', value: numberText(t.calls) },
    { label: 'Failed', value: failed, tone: 'err' },
    { label: 'Tokens in / out', value: `${formatTokenSums(t)}${noTokens}` },
    {
      label: 'Cost',
      value: `${formatCost(t.cost_usd)}${noPrice}`,
      hint: 'Estimate from the price list'
    },
    { label: 'A call', value: range(t.duration_ms), hint: 'Half of the calls took less' },
    { label: 'First token', value: range(t.ttft_ms) }
  ]
})
</script>

<template>
  <FactLine
    class="totals-strip"
    :facts="facts"
    aria-label="Totals of the chats shown"
    role="group"
    data-test="genai-totals"
  >
    <slot />
  </FactLine>
</template>

<style lang="scss" scoped>
.totals-strip {
  align-items: center;
}
</style>
