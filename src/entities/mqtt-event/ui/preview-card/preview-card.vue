<script lang="ts" setup>
import { computed } from 'vue'
import type { NormalizedEvent } from '@/shared/types'
import { PreviewCard } from '@/shared/ui'
import { mqttEventLink, mqttSummary, mqttTraffic } from '../../lib/mqtt-event'
import type { MqttPayload } from '../../types'

// A client of the MQTT broker: how it is, and the way to its talk.
const props = defineProps<{ event: NormalizedEvent<MqttPayload> }>()
const summary = computed(() => mqttSummary(props.event.payload))
const traffic = computed(() => mqttTraffic(props.event.payload))
</script>

<template>
  <PreviewCard
    :event="event"
    :title="summary.title"
    :subtitle="summary.line"
  >
    <template #facts>
      <span :class="{ 'mqtt-card__bad': event.payload.bad }">{{ summary.state }}</span>
      <span v-if="event.payload.version">MQTT {{ event.payload.version }}</span>
      <span v-if="summary.line !== traffic">{{ traffic }}</span>
      <RouterLink
        class="mqtt-card__link"
        :to="mqttEventLink(event.payload)"
      >
        Open the talk
      </RouterLink>
    </template>
  </PreviewCard>
</template>

<style scoped>
.mqtt-card__bad {
  color: var(--err);
}

.mqtt-card__link {
  color: var(--link);
}
</style>
