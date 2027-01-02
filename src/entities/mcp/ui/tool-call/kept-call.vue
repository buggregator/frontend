<script lang="ts" setup>
import { computed } from 'vue'
import { useFormats } from '@/shared/lib/formats'
import { argsLine, clientName, durationText, isByHand, startedText } from '../../lib/call-words'
import type { McpCallDetail } from '../../types'
import CallAnswer from '../call-detail/call-answer.vue'
import { CallState } from '../call-state'

// The call that is repeated, short: to compare the new answer with.
const props = defineProps<{ detail: McpCallDetail; isSaving: boolean }>()
const emit = defineEmits<{ download: [] }>()

const { formatFileSize } = useFormats()
const call = computed(() => props.detail.call)
const facts = computed(() => {
  const { duration_ms: ms, bytes_out: bytes, started_at: at } = call.value
  const who = isByHand(call.value) ? 'by hand' : props.detail.client && clientName(props.detail.client)
  return [durationText(ms), bytes !== null && formatFileSize(bytes), startedText(at), who].filter(Boolean).join(', ')
})
const args = computed(() => argsLine(call.value.args_start))
</script>

<template>
  <section
    class="kept-call"
    aria-label="The call that is repeated"
    data-test="mcp-kept-call"
  >
    <header class="kept-call__head">
      <h3>{{ isByHand(call) ? 'The call before' : 'The caught call' }}</h3>
      <CallState :call="call" />
      <span class="kept-call__facts">{{ facts }}</span>
    </header>
    <p
      v-if="!call.content"
      class="kept-call__facts"
    >
      Contents are not kept, so its answer is not here.
    </p>
    <template v-else>
      <p class="kept-call__args">
        {{ args || 'no arguments' }}
      </p>
      <p v-if="!detail.answer && call.error?.text">
        {{ call.error.text }}
      </p>
      <CallAnswer
        v-else
        title="Old answer"
        :answer="detail.answer"
        :client="null"
        :is-open="false"
        :is-saving="isSaving"
        @download="emit('download')"
      />
    </template>
  </section>
</template>

<style lang="scss" scoped>
.kept-call {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  overflow-wrap: anywhere;
}

.kept-call__head {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 12px;
  align-items: center;

  h3 {
    font-weight: 600;
  }
}

.kept-call__facts {
  color: var(--text-3);
  font-size: 12.5px;
}

.kept-call__args {
  @apply font-mono;

  font-size: 12px;
}
</style>
