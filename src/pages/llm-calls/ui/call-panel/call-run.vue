<script lang="ts" setup>
import { computed } from 'vue'
import { formatCost, formatMs, RunTimeline, type GenAICall, type Run } from '@/entities/genai'
import { countOf } from '@/shared/lib/formats/count-text'
import { AppButton } from '@/shared/ui'

// Every call of the same trace, on one time line: also those of other chats.
const props = defineProps<{ run: Run; call: GenAICall }>()
const emit = defineEmits<{ open: [call: GenAICall]; 'only-run': [] }>()

const summary = computed(() => {
  const { calls, wallMs } = props.run
  const priced = calls.filter((c) => c.cost_usd !== null)
  const cost = priced.length ? priced.reduce((n, c) => n + (c.cost_usd ?? 0), 0) : null
  const unpriced = calls.length - priced.length
  return [
    countOf(calls.length, 'call'),
    `${formatCost(cost)}${unpriced ? ` + ${unpriced} without price` : ''}`,
    formatMs(wallMs),
    `trace ${props.call.trace_id.slice(0, 12)}`
  ].join(' · ')
})
</script>

<template>
  <p class="call-run__summary">
    {{ summary }}
  </p>
  <RunTimeline
    :run="run"
    :selected-id="call.id"
    @select="emit('open', $event)"
  />
  <AppButton
    class="call-run__only"
    data-test="genai-only-run"
    @click="emit('only-run')"
  >
    Show the chats of this trace
  </AppButton>
</template>

<style lang="scss" scoped>
@use 'src/entities/genai/ui/genai' as g;

.call-run__summary {
  font-size: 13px;
  color: var(--g-muted);
}

.call-run__only {
  align-self: flex-start;
}
</style>
