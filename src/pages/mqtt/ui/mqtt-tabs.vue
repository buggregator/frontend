<script lang="ts" setup>
import { RouteName } from '@/shared/types'
import { Tabs } from '@/shared/ui'

// The pages of the MQTT section, for a look that draws the tabs a page gives.
defineProps<{ current: RouteName.MqttConnections | RouteName.MqttTopics | RouteName.MqttConnect }>()

const TABS = [
  { id: RouteName.MqttConnections, label: 'Connections', to: { name: RouteName.MqttConnections } },
  { id: RouteName.MqttTopics, label: 'Topics', to: { name: RouteName.MqttTopics } },
  { id: RouteName.MqttConnect, label: 'Connect', to: { name: RouteName.MqttConnect } }
]
</script>

<template>
  <Tabs
    as="link"
    class="mqtt-tabs"
    :tabs="TABS"
    :current="current"
    label="MQTT"
    test-prefix="mqtt-tab-"
  />
</template>

<style lang="scss" scoped>
// On a phone too they stand in the row of the header, which is no higher.
.mqtt-tabs {
  --tabs-h-phone: 28px;
}
</style>
