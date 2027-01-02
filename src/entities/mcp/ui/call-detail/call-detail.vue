<script lang="ts" setup>
import { computed } from 'vue'
import type { RouteLocationRaw } from 'vue-router'
import { formatDate, useFormats } from '@/shared/lib/formats'
import { AppButton, CopyButton, EventNote, JsonTreeView, KeyValues, SectionCard } from '@/shared/ui'
import { answerFacts } from '../../lib/answer-facts'
import { clientName, durationText, isByHand, isOpen } from '../../lib/call-words'
import { changedArgs, explainCall } from '../../lib/explain-call'
import type { McpCallDetail } from '../../types'
import { CallState } from '../call-state'
import CallAnswer from './call-answer.vue'
import CallSteps from './call-steps.vue'

// One call: what it means, what was sent and what came back, the rounds in
// between, and the facts of the exchange.
type Props = {
  detail: McpCallDetail
  linkTo: (id: string) => RouteLocationRaw
  isSaving?: boolean
  serverTo?: RouteLocationRaw
  // Absent: nothing to repeat.
  repeatTo?: RouteLocationRaw
}
const props = defineProps<Props>()
const emit = defineEmits<{ download: [] }>()

const { formatFileSize } = useFormats()

const call = computed(() => props.detail.call)
const note = computed(() => explainCall(props.detail))
const facts = computed(() => props.detail.answer && answerFacts(props.detail.answer, props.detail.client))

const args = computed(() => props.detail.request.arguments)
const hasArgs = computed(
  () => args.value != null && (typeof args.value !== 'object' || Object.keys(args.value).length > 0)
)
const nextArgs = computed(() => changedArgs(args.value, props.detail.next_ok?.arguments))

const received = computed(() => (call.value.bytes_out === null ? '' : formatFileSize(call.value.bytes_out)))
const sizes = computed(() =>
  [`${formatFileSize(call.value.bytes_in)} went out`, received.value && `${received.value} came back`]
    .filter(Boolean)
    .join(', ') + '.'
)
const took = (ms: number | null) =>
  durationText(ms) + (ms !== null && props.detail.questions.length ? ', without the wait for the person' : '')
const rows = computed(() => {
  const { client, protocol, trace, tool_use_id: toolUseId, request } = props.detail
  const { server, started_at: at, duration_ms: ms, http_status: http, rounds, method } = call.value
  return [
    { label: 'Called by', value: isByHand(call.value) ? 'a person, from Buggregator' : null },
    { label: 'Agent', value: client && [clientName(client), client.version].filter(Boolean).join(' ') },
    { label: 'Server', value: server.name },
    { label: 'Method', value: method },
    { label: 'Started', value: formatDate(at, 'DD.MM.YYYY HH:mm:ss') },
    { label: 'Took', value: isOpen(call.value) ? 'still running' : took(ms) },
    { label: 'Sent', value: formatFileSize(call.value.bytes_in) },
    { label: 'Received', value: received.value },
    { label: 'Requests', value: rounds > 1 ? rounds : null },
    { label: 'HTTP', value: http },
    { label: 'Protocol', value: protocol },
    { label: 'Hidden before saving', value: request.hidden.join(', ') },
    { label: 'Id of the call at the model', value: toolUseId },
    { label: 'Trace id', value: trace.id && (trace.by === 'buggregator' ? `${trace.id}, added by Buggregator` : trace.id) }
  ]
})
const headers = computed(() =>
  Object.entries(props.detail.headers ?? {}).map(([label, value]) => ({ label, value }))
)
</script>

<template>
  <article class="call-detail">
    <header class="call-detail__head">
      <h2 tabindex="-1">
        {{ call.name || call.method }}
      </h2>
      <CallState :call="call" />
      <AppButton
        v-if="repeatTo"
        class="call-detail__repeat"
        icon="repeat"
        :to="repeatTo"
        data-test="mcp-repeat"
      >
        Repeat with a change
      </AppButton>
    </header>

    <EventNote
      v-if="note"
      :tone="note.tone"
      :icon="note.icon"
      data-test="mcp-call-note"
    >
      <b>{{ note.title }}</b>
      <p>{{ note.text }}</p>
      <p
        v-if="call.state === 'protocol_error' && call.error?.text"
        class="call-detail__said"
      >
        {{ call.error.text }}
      </p>
    </EventNote>
    <EventNote
      v-if="detail.next_ok"
      icon="repeat"
    >
      <b>
        The next try<template v-if="nextArgs"> had <code>{{ nextArgs }}</code>, and it</template> worked.
      </b>
      <p>
        <RouterLink
          class="call-detail__link"
          :to="linkTo(detail.next_ok.id)"
        >
          Open that call
        </RouterLink>
      </p>
    </EventNote>
    <EventNote
      v-if="facts?.isOverLimit"
      tone="warn"
    >
      <b>Longer than the limit of Claude Code.</b>
      <p>{{ facts.length }}. {{ facts.limit }}</p>
    </EventNote>

    <EventNote
      v-if="!call.content"
      icon="lock"
      data-test="mcp-no-content"
    >
      <b>Contents are not kept.</b>
      <p>
        {{ sizes }}
        Only names, times and sizes are written down.
      </p>
    </EventNote>
    <div
      v-else
      class="call-detail__cols"
    >
      <SectionCard
        title="Arguments"
        flush
      >
        <template
          v-if="hasArgs"
          #actions
        >
          <CopyButton
            :text="JSON.stringify(args, null, 2)"
            label="Copy the arguments"
            icon-only
          />
        </template>
        <div
          v-if="hasArgs"
          class="call-detail__scroll"
        >
          <JsonTreeView :value="args" />
        </div>
        <p
          v-else
          class="call-detail__none"
        >
          {{ detail.request.truncated ? 'Too long to show.' : 'None.' }}
        </p>
        <p
          v-if="detail.request.truncated"
          class="call-detail__none"
        >
          Only the start is kept, the whole request was {{ formatFileSize(detail.request.size) }}. The server got all of it.
        </p>
      </SectionCard>
      <CallAnswer
        :answer="detail.answer"
        :client="detail.client"
        :is-open="isOpen(call)"
        :is-saving="isSaving"
        @download="emit('download')"
      />
    </div>

    <CallSteps :detail="detail" />
    <slot name="inside" />
    <SectionCard
      title="Details"
      flush
    >
      <KeyValues :rows="rows">
        <template #value="{ row }">
          <RouterLink
            v-if="row.label === 'Server' && serverTo"
            class="call-detail__link"
            :to="serverTo"
          >
            {{ row.value }}
          </RouterLink>
          <template v-else>
            {{ row.value }}
          </template>
        </template>
      </KeyValues>
    </SectionCard>
    <SectionCard
      v-if="headers.length"
      title="Headers of the request"
      :count="headers.length"
      flush
    >
      <KeyValues :rows="headers" />
    </SectionCard>
  </article>
</template>

<style lang="scss" scoped>
.call-detail {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
  container-type: inline-size;
}

.call-detail__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 12px;

  h2 {
    @apply font-mono;

    min-width: 0;
    font-size: 17px;
    font-weight: 600;
    overflow-wrap: anywhere;

    &:focus {
      outline: none;
    }
  }
}

.call-detail__repeat {
  margin-left: auto;
}

.call-detail__said {
  @apply font-mono;

  margin-top: 4px;
  font-size: 12px;
  overflow-wrap: anywhere;
}

.call-detail__link {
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

.call-detail__cols {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  align-items: start;
  gap: 12px;

  @container (max-width: 700px) {
    grid-template-columns: minmax(0, 1fr);
  }
}

.call-detail__scroll {
  max-height: 26rem;
  overflow: auto;
}

.call-detail__none {
  padding: 8px 14px 10px;
  color: var(--text-3);
  font-size: 12.5px;
}
</style>
