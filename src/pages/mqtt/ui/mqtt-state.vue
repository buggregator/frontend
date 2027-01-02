<script lang="ts" setup>
import { computed } from 'vue'
import { closedPort, type MqttStatus } from '@/entities/mqtt'
import { RouteName } from '@/shared/types'
import { StatusPanel } from '@/shared/ui'

// Why there are no clients to show.
type Props = {
  state: 'error' | 'unsupported' | 'empty'
  // What the page lists.
  what?: 'client' | 'topic'
  error: string
  status: MqttStatus | null
  // Where an app connects to.
  address: string
}
const props = withDefaults(defineProps<Props>(), { what: 'client' })
const emit = defineEmits<{ retry: [] }>()

const HOW = { name: RouteName.MqttConnect }
const titleOfNone = computed(() => {
  if (props.what === 'topic') return props.status?.topics ? 'No topic in this project' : 'No message has been sent yet'
  return props.status?.clients ? 'No client in this project' : 'No client has connected yet'
})
const empty = computed(
  () =>
    (props.status && closedPort(props.status)) ?? {
      title: titleOfNone.value,
      text: `Give your app the address ${props.address}, and ${props.what === 'topic' ? 'what it sends' : 'its talk with the broker'} shows up here.`
    }
)
</script>

<template>
  <StatusPanel
    v-if="state === 'error'"
    tone="error"
    :title="`Could not load the MQTT ${what}s`"
    :text="error"
    action-label="Try again"
    @action="emit('retry')"
  />
  <StatusPanel
    v-else-if="state === 'unsupported'"
    title="This server does not show MQTT"
    text="It came with a newer Buggregator server, or the module mqtt is switched off. Update the server, or switch the module on and restart."
  />
  <StatusPanel
    v-else
    :title="empty.title"
    :text="empty.text"
    action-label="How to connect"
    action-icon="book"
    :action-to="HOW"
    data-test="mqtt-empty"
  />
</template>
