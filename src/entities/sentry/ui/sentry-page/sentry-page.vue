<script lang="ts" setup>
import { computed, watch } from 'vue'
import { toDate } from '@/shared/lib/formats/date-time'
import { usePane } from '@/shared/lib/shell'
import type { NormalizedEvent } from '@/shared/types'
import { EventTag, EventView } from '@/shared/ui'
import { isSentryMessage, resolveExceptionValues, sentryMessageText } from '../../lib/resolve-exceptions'
import { useOpenedErrors } from '../../lib/use-opened-errors'
import type { Sentry } from '../../types'
import { useSentrySections } from './use-sentry-sections'

type Props = {
  event: NormalizedEvent<Sentry>
}

const props = defineProps<Props>()

const { markOpened } = useOpenedErrors()
// Shown beside the list by itself it is not opened yet: its mark stays.
const pane = usePane()
watch(
  () => (pane?.isPicked.value === false ? undefined : props.event.id),
  (id) => id && markOpened(id),
  { immediate: true }
)

const { sections } = useSentrySections(() => props.event)

const payload = computed(() => props.event.payload)
const exception = computed(() => resolveExceptionValues(payload.value)[0])
const message = computed(() => sentryMessageText(payload.value))
const level = computed(() => payload.value.level || 'error')

// A message is its own title; its attached stack has no type worth naming.
const isMessage = computed(() => isSentryMessage(payload.value))
const title = computed(() =>
  isMessage.value ? message.value : exception.value?.type || 'Unknown error'
)
const subtitle = computed(() =>
  isMessage.value ? `a message at level ${level.value}` : exception.value?.value || ''
)

const TONES = { fatal: 'err', error: 'err', warning: 'warn', info: 'info' } as const
const tone = computed(() => TONES[level.value as keyof typeof TONES])

const date = computed(() => {
  const ts = payload.value.timestamp
  if (!ts) return null
  return toDate(typeof ts === 'number' ? ts * 1000 : ts)
})
</script>

<template>
  <EventView
    :type="event.type"
    :title="title"
    :subtitle="subtitle"
    :date="date"
    :sections="sections"
    class="sentry-page"
  >
    <template #facts>
      <EventTag :tone="tone">
        {{ level }}
      </EventTag>
      <EventTag
        v-for="fact in [payload.platform, payload.transaction, payload.release].filter(Boolean)"
        :key="fact"
      >
        {{ fact }}
      </EventTag>
    </template>
  </EventView>
</template>
