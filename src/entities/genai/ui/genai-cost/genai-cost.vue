<script lang="ts" setup>
import { computed } from 'vue'
import { costReason, formatCost } from '../../lib'
import type { GenAICall } from '../../types'

// The estimated cost of a call; an unknown one is «—» and says why.
type Props = {
  call: Pick<GenAICall, 'cost_usd' | 'input_tokens' | 'output_tokens' | 'provider'>
}

const props = defineProps<Props>()
const reason = computed(() => costReason(props.call))
</script>

<template>
  <span
    v-if="reason"
    class="genai-cost genai-cost--unknown"
    :title="`Price unknown: ${reason}`"
  ><span aria-hidden="true">—</span><span class="sr-only">price unknown</span></span>
  <span
    v-else
    class="genai-cost"
    title="Estimate from the price list"
  >{{ formatCost(call.cost_usd) }}</span>
</template>

<style lang="scss" scoped>
@use '../genai' as g;

.genai-cost {
  @include g.mono;

  justify-self: start;
  white-space: nowrap;
}

.genai-cost--unknown {
  border-bottom: 1px dotted currentColor;
  cursor: help;
}
</style>
