<script lang="ts" setup>
import { computed } from 'vue'
import { RouteName, type NormalizedEvent } from '@/shared/types'
import { CodeLines, PreviewCard } from '@/shared/ui'
import {
  frameSnippet,
  isSentryMessage,
  resolveExceptionValues,
  sentryMessageText,
  topFrame,
  useKnownTrace,
  useOpenedErrors
} from '../../lib'
import type { Sentry } from '../../types'

type Props = {
  event: NormalizedEvent<Sentry>
}

const props = defineProps<Props>()

const exception = computed(() => resolveExceptionValues(props.event.payload)[0])
const message = computed(() => sentryMessageText(props.event.payload))

// A message is its own title, with a stack attached to it or not.
const isMessage = computed(() => isSentryMessage(props.event.payload))
const title = computed(() =>
  isMessage.value ? message.value : exception.value?.type || exception.value?.value || 'Unknown error'
)
const subtitle = computed(() => (isMessage.value || !exception.value?.type ? '' : exception.value.value || ''))

const snippet = computed(() => frameSnippet(topFrame(exception.value)))

const { isOpened } = useOpenedErrors()

// A link to the trace only when the server has stored it (a transaction of it) (#9251): an
// SDK sets a trace id on every error, with tracing or without. The feed gets
// the server's preview (top-level trace_id); a full event has contexts.
const traceId = computed(() => {
  const payload = props.event.payload as Sentry & { trace_id?: unknown }
  const id = payload?.trace_id ?? payload?.contexts?.trace?.trace_id
  return typeof id === 'string' && id ? id : null
})
const traceKnown = useKnownTrace(traceId)
const traceLink = computed(() =>
  traceKnown.value && traceId.value
    ? { name: RouteName.SentryTraceDetail, params: { traceId: traceId.value } }
    : null
)
</script>

<template>
  <PreviewCard
    :event="event"
    :title="title"
    :subtitle="subtitle"
    :hot="!isOpened(event.id)"
  >
    <CodeLines
      v-if="snippet"
      class="sentry-card__code"
      v-bind="snippet"
    />

    <template
      v-if="traceLink"
      #facts
    >
      <RouterLink
        :to="traceLink"
        class="sentry-card__trace"
        data-test="sentry-card-trace"
      >
        Trace
      </RouterLink>
    </template>
  </PreviewCard>
</template>

<style lang="scss" scoped>
.sentry-card__code {
  margin-top: 8px;
  border: 1px solid var(--edge);
  border-radius: 6px;
}

.sentry-card__trace {
  color: var(--link);
  font-weight: 500;

  &:hover {
    text-decoration: underline;
  }
}
</style>
