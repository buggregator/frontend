<script lang="ts" setup>
import moment from 'moment'
import { computed, watch } from 'vue'
import type { NormalizedEvent } from '@/shared/types'
import { EventTag, EventView } from '@/shared/ui'
import { resolveExceptionValues, sentryMessageText } from '../../lib/resolve-exceptions'
import { useOpenedErrors } from '../../lib/use-opened-errors'
import type { Sentry } from '../../types'
import { useSentrySections } from './use-sentry-sections'

type Props = {
  event: NormalizedEvent<Sentry>
}

const props = defineProps<Props>()

const { markOpened } = useOpenedErrors()
watch(() => props.event.id, markOpened, { immediate: true })

const { sections } = useSentrySections(() => props.event)

const payload = computed(() => props.event.payload)
const exception = computed(() => resolveExceptionValues(payload.value)[0])
const message = computed(() => sentryMessageText(payload.value))
const level = computed(() => payload.value.level || 'error')

// A message is its own title; its attached stack has no type worth naming.
const isMessage = computed(() => !!message.value && exception.value?.type === 'Message')
const title = computed(() =>
  isMessage.value ? message.value : exception.value?.type || message.value || 'Unknown error'
)
const subtitle = computed(() =>
  exception.value && !isMessage.value
    ? exception.value.value || ''
    : `a message at level ${level.value}`
)

const TONES = { fatal: 'err', error: 'err', warning: 'warn', info: 'info' } as const
const tone = computed(() => TONES[level.value as keyof typeof TONES])

const time = computed(() => {
  const ts = payload.value.timestamp
  if (!ts) return ''
  return (typeof ts === 'number' ? moment.unix(ts) : moment(ts)).format('DD.MM.YYYY HH:mm:ss')
})
</script>

<template>
  <EventView
    :type="event.type"
    :title="title"
    :subtitle="subtitle"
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
      <time class="sentry-page__time">{{ time }}</time>
    </template>
  </EventView>
</template>

<style lang="scss" scoped>
.sentry-page__time {
  color: var(--text-3);
  font-size: 12.5px;
  font-variant-numeric: tabular-nums;
}
</style>
