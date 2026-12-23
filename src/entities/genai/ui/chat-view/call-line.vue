<script lang="ts" setup>
import { computed } from 'vue'
import { IconSvg } from '@/shared/ui'
import { callOutcome, formatCost, formatMs, formatTokenPair, isUsualFinish, modelName } from '../../lib'
import type { GenAICall } from '../../types'
import { GenaiLabel } from '../genai-label'
import { ProviderGlyph } from '../provider-glyph'

// A call at its place in the text: a button that opens its details.
type Props = {
  call: GenAICall
  number: number
  isOpen: boolean
  isNew?: boolean
  // The number of the call it repeats.
  retryOf?: number
}

const props = withDefaults(defineProps<Props>(), { retryOf: undefined })
const emit = defineEmits<{ open: [] }>()

const outcome = computed(() => callOutcome(props.call))
const isOdd = computed(() => !outcome.value.failed && !isUsualFinish(props.call.finish_reason))
const numbers = computed(() => {
  const { input_tokens: sent, output_tokens: got, cost_usd: cost, duration_ms: ms } = props.call
  if (sent === null && got === null) return formatMs(ms)
  return `${formatTokenPair(props.call)} tok · ${formatCost(cost)} · ${formatMs(ms)}`
})
</script>

<template>
  <button
    type="button"
    class="call-line"
    :class="{ 'call-line--open': isOpen }"
    :aria-expanded="isOpen"
    data-test="genai-call-line"
    @click="emit('open')"
  >
    <span class="call-line__number"><span class="sr-only">Call </span>#{{ number }}</span>
    <span class="call-line__model">
      <ProviderGlyph :provider="call.provider" />
      <span>{{ modelName(call) }}</span>
    </span>
    <GenaiLabel
      v-if="isNew"
      tone="new"
    >
      new
    </GenaiLabel>
    <GenaiLabel v-if="retryOf">
      retry of #{{ retryOf }}
    </GenaiLabel>
    <GenaiLabel
      v-if="outcome.failed"
      tone="error"
    >
      {{ outcome.text }}
    </GenaiLabel>
    <GenaiLabel
      v-if="isOdd"
      tone="warn"
    >
      {{ call.finish_reason }}
    </GenaiLabel>
    <span
      class="call-line__rule"
      aria-hidden="true"
    />
    <span
      class="call-line__numbers"
      title="Tokens in / out · cost (estimate) · duration"
    >{{ numbers }}</span>
    <IconSvg
      name="chevron-right"
      size="xs"
      class="call-line__go"
    />
  </button>
</template>

<style lang="scss" scoped>
@use '../genai' as g;

.call-line {
  @include g.call-line;
}

.call-line--open {
  border-radius: 5px 5px 0 0;
  background: var(--g-sel);

  &:hover {
    background: var(--g-sel);
  }

  .call-line__rule {
    border-color: var(--g-sel-line);
    opacity: 0.5;
  }
}
</style>
