<script lang="ts" setup>
import { computed } from 'vue'
import { closedPort, upstreamTrouble, type MqttStatus } from '@/entities/mqtt'
import { EventNote } from '@/shared/ui'

// Apps cannot connect now: the port is closed, or there is no broker behind it.
const props = defineProps<{ status: MqttStatus | null }>()

const closed = computed(() => props.status && closedPort(props.status))
const trouble = computed(() => upstreamTrouble(props.status?.upstream))
</script>

<template>
  <div
    role="status"
    class="broker-note"
  >
    <EventNote
      v-if="closed"
      tone="err"
      data-test="mqtt-closed"
    >
      <b>{{ closed.title }}.</b>
      <p>{{ closed.text }}</p>
    </EventNote>
    <EventNote
      v-else-if="trouble"
      tone="err"
      data-test="mqtt-broker-down"
    >
      <b>Your broker does not answer: {{ status?.upstream?.address }}, {{ trouble }}.</b>
      <p>
        Apps cannot connect. <slot />
      </p>
    </EventNote>
  </div>
</template>
