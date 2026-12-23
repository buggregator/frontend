<script lang="ts" setup>
import { computed } from 'vue'
import { formatCost, formatMs, runRefOf, RunTimeline, type GenAICall, type Run } from '@/entities/genai'

// Every call of the same trace or conversation, on one time line.
const props = defineProps<{ run: Run; call: GenAICall }>()
const emit = defineEmits<{ open: [id: string]; 'only-run': [] }>()

const ref = computed(() => runRefOf(props.call))
const summary = computed(() => {
  const { calls, wallMs } = props.run
  const priced = calls.filter((c) => c.cost_usd !== null)
  const cost = priced.length ? priced.reduce((n, c) => n + (c.cost_usd ?? 0), 0) : null
  const unpriced = calls.length - priced.length
  return [
    `${calls.length} ${calls.length === 1 ? 'call' : 'calls'}`,
    `${formatCost(cost)}${unpriced ? ` + ${unpriced} without price` : ''}`,
    formatMs(wallMs),
    `${ref.value?.kind} ${ref.value?.id.slice(0, 12)}`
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
    @select="emit('open', $event.id)"
  />
  <button
    type="button"
    class="call-run__only"
    data-test="genai-only-run"
    @click="emit('only-run')"
  >
    Show only these calls in the table
  </button>
</template>

<style lang="scss" scoped>
@use 'src/entities/genai/ui/genai' as g;

.call-run__summary {
  font-size: 13px;
  color: var(--g-muted);
}

.call-run__only {
  @include g.focus;

  align-self: flex-start;
  height: 28px;
  padding: 0 10px;
  border: 1px solid var(--g-line-2);
  border-radius: 4px;
  font-size: 12px;

  &:hover {
    background: var(--g-hover);
  }
}
</style>
