<script lang="ts" setup>
import { computed } from 'vue'
import type { NormalizedEvent } from '@/shared/types'
import { AppButton, CopyButton, EventTag, EventView } from '@/shared/ui'
import { levelTone, messageTitle, monologLevelKey, monologTraceId } from '../../lib'
import type { Monolog } from '../../types'
import { useMonologSections } from './use-monolog-sections'

type Props = {
  event: NormalizedEvent<Monolog>
}

const props = defineProps<Props>()

const { sections } = useMonologSections(() => props.event)

const payload = computed(() => props.event.payload)
const level = computed(() => monologLevelKey(payload.value.level, payload.value.level_name))

// The lines it stands among: of its request when the record names one, else
// of its channel.
const lines = computed(() => {
  const trace = monologTraceId(payload.value)
  return trace
    ? { label: 'Lines of this request', to: { path: '/logs', query: { trace, window: 'all' } } }
    : { label: 'Lines of this channel', to: { path: '/logs', query: { channel: payload.value.channel, window: 'all' } } }
})
</script>

<template>
  <EventView
    :type="event.type"
    :title="messageTitle(payload.message).title"
    :date="event.date"
    :sections="sections"
    stacked
  >
    <template #facts>
      <EventTag
        :tone="levelTone(level)"
        data-test="monolog-level"
      >
        {{ payload.level_name || level.toUpperCase() }}
      </EventTag>
      <EventTag v-if="payload.channel">
        channel {{ payload.channel }}
      </EventTag>
    </template>

    <template #actions>
      <AppButton
        :to="lines.to"
        icon="logs"
        data-test="monolog-lines"
      >
        {{ lines.label }}
      </AppButton>
      <CopyButton
        :text="payload.message"
        label="Copy the message"
      />
    </template>
  </EventView>
</template>
