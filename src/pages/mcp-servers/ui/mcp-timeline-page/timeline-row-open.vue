<script lang="ts" setup>
import { computed } from 'vue'
import { RouterLink, type RouteLocationRaw } from 'vue-router'
import { durationText, TIES, type McpCallDetail, type TimelineLine } from '@/entities/mcp'
import { eventLink } from '@/shared/lib/event-link'
import { AppButton, CodeSnippet, EventNote, IconSvg, KeyValues } from '@/shared/ui'

// What a row of the timeline says when it is opened.
type Props = {
  line: TimelineLine
  // Of a call; null while it is read, or it could not be.
  call: McpCallDetail | null
  error: string
  isDeleted: boolean
  callTo: RouteLocationRaw
}
const props = defineProps<Props>()
const emit = defineEmits<{ retry: [] }>()

const SHOWN = 600
const short = (text: string) => (text.length > SHOWN ? `${text.slice(0, SHOWN)}…` : text)

const args = computed(() => {
  const value = props.call?.request.arguments
  return value == null ? '' : short(JSON.stringify(value, null, 2))
})
const answer = computed(() => short(props.call?.answer?.text || props.call?.call.error?.text || ''))
const facts = computed(() => [
  { label: 'What', value: props.line.title },
  { label: 'Answer', value: props.line.word },
  { label: 'Began', value: `+${durationText(props.line.start_ms) || '0 ms'}` },
  { label: 'Took', value: props.line.duration_ms ? durationText(props.line.duration_ms) : null }
])
const eventTo = computed(() => {
  const { event } = props.line
  return event && eventLink({ type: event.type, uuid: event.id })
})
</script>

<template>
  <template v-if="line.kind === 'call'">
    <p v-if="!call && isDeleted">
      The call is gone: it was deleted, or made room for newer ones.
    </p>
    <EventNote
      v-else-if="!call && error"
      tone="warn"
    >
      Could not load the call. {{ error }}
      <AppButton
        data-test="timeline-call-retry"
        @click="emit('retry')"
      >
        Try again
      </AppButton>
    </EventNote>
    <p v-else-if="!call">
      Loading the call…
    </p>
    <p v-else-if="!call.call.content">
      Contents are not kept: only names, times and sizes.
    </p>
    <div
      v-else
      class="timeline-open__cols"
    >
      <CodeSnippet
        :code="args || 'None.'"
        title="Arguments"
        language="json"
        :copyable="!!args"
      />
      <CodeSnippet
        :code="answer || (line.duration_ms === null ? 'Not yet.' : 'No text.')"
        title="What the agent got"
        language="plaintext"
        :copyable="!!answer"
      />
    </div>
    <div v-if="!isDeleted">
      <AppButton
        icon="arrow-right"
        :to="callTo"
      >
        Open the call
      </AppButton>
    </div>
  </template>
  <template v-else>
    <KeyValues
      :rows="facts"
      plain
    />
    <p
      v-if="line.tie"
      class="timeline-open__tie"
    >
      <IconSvg
        :name="line.tie === 'time' ? 'help' : 'link'"
        size="xs"
      />
      <span><b>{{ TIES[line.tie].word }}:</b> {{ TIES[line.tie].why }}.</span>
    </p>
    <RouterLink
      v-if="eventTo"
      class="timeline-open__link"
      :to="eventTo"
    >
      Open {{ line.kind === 'error' ? 'the error' : 'it' }}
    </RouterLink>
  </template>
</template>

<style lang="scss" scoped>
.timeline-open__cols {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  align-items: start;
  gap: 12px;

  @container (max-width: 560px) {
    grid-template-columns: minmax(0, 1fr);
  }
}

.timeline-open__tie {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--text-2);
  font-size: 12.5px;
}

.timeline-open__link {
  align-self: flex-start;
  color: var(--link);

  @media (max-width: 767px) {
    display: inline-flex;
    align-items: center;
    min-height: 40px;
  }

  &:hover {
    text-decoration: underline;
  }
}
</style>
