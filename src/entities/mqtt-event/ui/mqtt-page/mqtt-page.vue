<script lang="ts" setup>
import { computed } from 'vue'
import type { NormalizedEvent } from '@/shared/types'
import { AppButton, EventView } from '@/shared/ui'
import { mqttEventLink, mqttSummary, mqttTraffic } from '../../lib/mqtt-event'
import type { MqttPayload } from '../../types'

// The page of the card: in short how the client is, and the way to all of it.
const props = defineProps<{ event: NormalizedEvent<MqttPayload> }>()
const summary = computed(() => mqttSummary(props.event.payload))
const facts = computed(() => [...new Set([summary.value.state, summary.value.line, mqttTraffic(props.event.payload)])].join(', '))
</script>

<template>
  <EventView
    :type="event.type"
    :title="summary.title"
    :sections="[]"
  >
    <template #facts>
      <span>{{ facts }}</span>
      <AppButton
        variant="primary"
        icon="arrow-right"
        :to="mqttEventLink(event.payload)"
        data-test="mqtt-event-open"
      >
        Open the talk
      </AppButton>
    </template>
  </EventView>
</template>
