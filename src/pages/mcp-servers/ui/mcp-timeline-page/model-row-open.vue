<script lang="ts" setup>
import { computed } from 'vue'
import { durationText, type AskedCall, type TimelineLine } from '@/entities/mcp'
import { countOf } from '@/shared/lib/formats/count-text'
import { RouteName } from '@/shared/types'
import { AppButton, KeyValues } from '@/shared/ui'

// A request to the model, opened: what it took and which calls it asked for.
// What was said stays on the page of LLM calls.
const props = defineProps<{ line: TimelineLine; calls: AskedCall[] }>()
const emit = defineEmits<{ open: [row: string] }>()

const facts = computed(() => {
  const { model, sub, word, start_ms: start, duration_ms: took, tokens } = props.line
  const cached = tokens?.cached ? `, ${tokens.cached.toLocaleString('en-US')} of them from the cache` : ''
  return [
    { label: 'Model', value: model },
    { label: 'Provider', value: sub },
    { label: 'Answer', value: word },
    { label: 'Began', value: `+${durationText(start) || '0 ms'}` },
    { label: 'Took', value: took ? durationText(took) : null },
    { label: 'Read', value: tokens?.in == null ? null : countOf(tokens.in, 'token') + cached },
    { label: 'Wrote', value: tokens?.out == null ? null : countOf(tokens.out, 'token') }
  ]
})
// Any call of a chat names it.
const talkTo = computed(() => {
  const id = props.line.genai_call_id
  return id ? { name: RouteName.LlmChat, params: { chatId: id }, query: { call: id } } : null
})
</script>

<template>
  <KeyValues
    :rows="facts"
    plain
  />
  <div
    v-if="calls.length"
    class="model-open__calls"
  >
    <span>It asked for</span>
    <AppButton
      v-for="call in calls"
      :key="call.id"
      data-test="timeline-to-call"
      @click="emit('open', call.id)"
    >
      {{ call.title }}{{ call.isGuess ? ', a guess' : '' }}
    </AppButton>
  </div>
  <p v-else-if="!line.is_error">
    No call to an MCP server is known to come from this answer.
  </p>
  <div v-if="talkTo">
    <AppButton
      icon="arrow-right"
      :to="talkTo"
      data-test="timeline-to-talk"
    >
      Read what was said
    </AppButton>
  </div>
</template>

<style lang="scss" scoped>
.model-open__calls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
</style>
