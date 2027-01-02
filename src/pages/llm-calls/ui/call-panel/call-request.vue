<script lang="ts" setup>
import { computed } from 'vue'
import { formatMs, type GenAICallDetail } from '@/entities/genai'
import { browserDateTime } from '@/shared/lib/formats/browser-time'
import { EventDetailSection, TableBase, TableBaseRow } from '@/shared/ui'

// Who was called, how, with which settings.
const props = defineProps<{ call: GenAICallDetail }>()

const status = computed(() => {
  const { status_code: code, error, source } = props.call
  if (code) return String(code)
  if (error) return 'no answer'
  return source === 'span' ? 'not known (span)' : 'not known'
})

type Row = [title: string, value: string]
const filled = (rows: Row[]) => rows.filter(([, value]) => value)

const about = computed(() => {
  const c = props.call
  const asked = c.request_model && c.request_model !== c.model ? ` (asked for ${c.request_model})` : ''
  const first = c.stream ? `first token ${formatMs(c.ttft_ms)}` : 'not streamed'
  return filled([
    ['Provider', [c.provider, c.api].filter(Boolean).join(' · ')],
    ['Model', `${c.model}${asked}`],
    ['Source', c.source === 'span' ? 'span' : 'HTTP proxy'],
    ['Service', c.service],
    ['Host', c.host],
    ['Project', c.project],
    ['Started', browserDateTime(c.started_at)],
    ['Duration', `${formatMs(c.duration_ms)} · ${first}`],
    ['HTTP status', status.value],
    ['Finish reason', c.finish_reason]
  ])
})
const settings = computed(() =>
  Object.entries(props.call.params).map(
    ([key, value]): Row => [key, typeof value === 'string' ? value : JSON.stringify(value)]
  )
)
const ids = computed(() =>
  filled([
    ['id', props.call.id],
    ['response_id', props.call.response_id],
    ['trace_id', props.call.trace_id],
    ['span_id', props.call.span_id],
    ['conversation_id', props.call.conversation_id]
  ])
)
const sections = computed(() => [
  { title: 'Call', rows: about.value },
  { title: 'Settings sent', rows: settings.value },
  { title: 'Ids', rows: ids.value }
])
</script>

<template>
  <EventDetailSection
    v-for="section in sections"
    :key="section.title"
    :title="section.title"
  >
    <TableBase v-if="section.rows.length">
      <TableBaseRow
        v-for="[title, value] in section.rows"
        :key="title"
        :title="title"
      >
        {{ value }}
      </TableBaseRow>
    </TableBase>
    <p v-else>
      Only the defaults: no settings were sent.
    </p>
  </EventDetailSection>
</template>
