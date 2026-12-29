<script lang="ts" setup>
import { plainError } from '@/shared/lib/plugin-words'
import { EventNote } from '@/shared/ui'
import { notTakenWhy } from '../../lib'
import type { PluginTry } from '../../types'
import { PluginCard } from '../plugin-card'

// What a try-out on one request gave: the card, or why there is none.
defineProps<{ outcome: { result: PluginTry } | { refused: string }; name: string }>()
</script>

<template>
  <EventNote
    v-if="'refused' in outcome"
    tone="err"
    data-test="plugin-try-refused"
  >
    <b>Could not try it.</b> {{ outcome.refused }}
  </EventNote>
  <EventNote
    v-else-if="outcome.result.error"
    tone="err"
    data-test="plugin-try-error"
  >
    <b>No card.</b> {{ plainError(outcome.result.error) }}
    <p class="plugin-outcome__message">
      {{ outcome.result.error }}
    </p>
  </EventNote>
  <EventNote
    v-else-if="!outcome.result.taken"
    tone="warn"
    data-test="plugin-try-not-taken"
  >
    <b>The plugin does not take this request.</b> {{ notTakenWhy(outcome.result.why) }}
  </EventNote>
  <div
    v-else
    class="plugin-outcome"
  >
    <EventNote
      v-if="outcome.result.warnings.length"
      tone="warn"
    >
      {{ outcome.result.warnings.join('. ') }}
    </EventNote>
    <PluginCard
      v-if="outcome.result.card"
      :card="outcome.result.card"
      :name="name"
    />
    <EventNote v-else>
      The plugin looked at this request and made no card.
    </EventNote>
  </div>
</template>

<style lang="scss" scoped>
.plugin-outcome {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;
}

.plugin-outcome__message {
  @apply font-mono;

  color: var(--err);
  font-size: 12px;
}
</style>
