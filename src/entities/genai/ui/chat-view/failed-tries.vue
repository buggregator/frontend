<script lang="ts" setup>
import { computed } from 'vue'
import { callOutcome, modelName } from '../../lib'
import type { GenAITurn } from '../../types'
import { GenaiLabel } from '../genai-label'
import { ProviderGlyph } from '../provider-glyph'

// The same request failed several times in a row: one line for all.
const props = defineProps<{ turns: GenAITurn[]; numbers: Map<string, number> }>()
const emit = defineEmits<{ expand: [] }>()

const first = computed(() => props.turns[0])
const last = computed(() => props.turns.at(-1)!)
</script>

<template>
  <section>
    <button
      type="button"
      class="failed-tries"
      aria-expanded="false"
      data-test="genai-tries"
      @click="emit('expand')"
    >
      <span class="call-line__number">#{{ numbers.get(first.id) }}–#{{ numbers.get(last.id) }}</span>
      <span class="call-line__model">
        <ProviderGlyph :provider="first.provider" />
        <span>{{ modelName(first) }}</span>
      </span>
      <GenaiLabel tone="error">
        {{ turns.length }} failed tries · {{ callOutcome(first).text }}
      </GenaiLabel>
      <span
        class="call-line__rule"
        aria-hidden="true"
      />
      <span class="failed-tries__more">Show each</span>
    </button>
    <p class="failed-tries__error">
      {{ last.error }}
    </p>
  </section>
</template>

<style lang="scss" scoped>
@use '../genai' as g;

.failed-tries {
  @include g.call-line;
}

.failed-tries__more {
  color: var(--g-accent);
}

.failed-tries__error {
  @include g.error-box;

  margin-top: 6px;
}
</style>
