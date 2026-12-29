<script lang="ts" setup>
import { computed } from 'vue'
import { plainError } from '@/shared/lib/plugin-words'
import { CodeSnippet, EventNote } from '@/shared/ui'
import { notTakenWhy } from '../../lib'
import type { PluginTry } from '../../types'
import { PluginCard } from '../plugin-card'
import PluginMessages from './plugin-messages.vue'

// What a try-out gave: the card, or why there is none. `port`: the messages of
// a plugin with a port of its own; it may take requests too.
type Props = {
  outcome: { result: PluginTry } | { refused: string }
  name: string
  source: string
  port?: boolean
}
const props = defineProps<Props>()

// A request it took, or did not and says why, has no messages.
const isOfPort = computed(() => {
  if (!('result' in props.outcome)) return false
  const { messages, card, why, taken, error } = props.outcome.result
  return !!messages || (!!props.port && !card && !why && !(taken && error))
})
</script>

<template>
  <EventNote
    v-if="'refused' in outcome"
    tone="err"
    data-test="plugin-try-refused"
  >
    <b>Could not try it.</b> {{ outcome.refused }}
  </EventNote>
  <PluginMessages
    v-else-if="isOfPort"
    :result="outcome.result"
    :name="name"
    :source="source"
  />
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
    <CodeSnippet
      v-if="outcome.result.reply"
      :title="`Reply to the sender: ${outcome.result.reply.status}`"
      :code="outcome.result.reply.body"
      wrap
      data-test="plugin-http-reply"
    />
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
