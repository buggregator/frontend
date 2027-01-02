<script lang="ts" setup>
import { computed } from 'vue'
import type { RouteLocationRaw } from 'vue-router'
import { useFormats } from '@/shared/lib/formats'
import { AppButton, EventNote, SectionCard } from '@/shared/ui'
import { durationText, isOpen } from '../../lib/call-words'
import { explainCall } from '../../lib/explain-call'
import type { McpReply } from '../../list-types'
import type { McpCallDetail } from '../../types'
import CallAnswer from '../call-detail/call-answer.vue'
import CallSteps from '../call-detail/call-steps.vue'
import { CallState } from '../call-state'
import QuestionForm from './question-form.vue'

// A call made by hand: how far it is, what the server asks, what came back.
type Props = {
  detail: McpCallDetail
  callTo: RouteLocationRaw
  // A stop or a reply is on its way.
  busy: boolean
  isSaving: boolean
  // Beside the answer of another call.
  answerTitle?: string
}
const props = defineProps<Props>()
const emit = defineEmits<{ stop: []; reply: [replies: Record<string, McpReply>]; download: [] }>()

const { formatFileSize } = useFormats()
const call = computed(() => props.detail.call)
const isGoing = computed(() => isOpen(call.value))
const note = computed(() => explainCall(props.detail))
const open = computed(() => props.detail.questions.filter(({ action }) => action === null))
// The open question stands above, in its form.
const past = computed(() => ({ ...props.detail, questions: props.detail.questions.filter(({ action }) => action !== null) }))
const facts = computed(() => {
  const { duration_ms: ms, bytes_out: bytes } = call.value
  return [durationText(ms), bytes !== null && formatFileSize(bytes)].filter(Boolean).join(', ')
})
</script>

<template>
  <div class="sent-call">
    <header class="sent-call__head">
      <span role="status"><CallState :call="call" /></span>
      <span
        v-if="!isGoing && facts"
        class="sent-call__facts"
      >{{ facts }}</span>
      <AppButton
        v-if="isGoing"
        icon="stop"
        variant="danger"
        :busy="busy"
        data-test="mcp-call-stop"
        @click="emit('stop')"
      >
        Stop
      </AppButton>
      <AppButton
        icon="arrow-right"
        variant="quiet"
        :to="callTo"
        data-test="mcp-call-open"
      >
        Open the call
      </AppButton>
    </header>

    <SectionCard v-if="call.state === 'waiting'">
      <QuestionForm
        :key="`${call.id} ${call.rounds} ${open.map(({ key }) => key).join()}`"
        :questions="open"
        :busy="busy"
        @reply="emit('reply', $event)"
      />
    </SectionCard>
    <EventNote
      v-if="note"
      :tone="note.tone"
      :icon="note.icon"
    >
      <b>{{ note.title }}</b>
      <p>{{ note.text }}</p>
      <p v-if="call.state === 'protocol_error' && call.error?.text">
        {{ call.error.text }}
      </p>
    </EventNote>
    <EventNote
      v-if="!call.content"
      icon="lock"
    >
      <b>Contents are not kept, so the answer cannot be shown.</b>
      <p>Only names, times and sizes are written down.</p>
    </EventNote>
    <CallAnswer
      v-else-if="call.state !== 'waiting'"
      :title="answerTitle"
      :answer="detail.answer"
      :client="null"
      :is-open="isGoing"
      :is-saving="isSaving"
      @download="emit('download')"
    />
    <CallSteps :detail="past" />
  </div>
</template>

<style lang="scss" scoped>
.sent-call {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
  overflow-wrap: anywhere;
}

.sent-call__head {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 12px;
  align-items: center;
  min-height: 28px;

  > :last-child {
    margin-left: auto;
  }
}

.sent-call__facts {
  color: var(--text-3);
  font-size: 12.5px;
}
</style>
