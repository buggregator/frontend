<script lang="ts" setup>
import { RouteName } from '@/shared/types'
import { Tabs } from '@/shared/ui'

// The pages of the MCP section, for a look that draws the tabs a page gives.
defineProps<{ current: RouteName.McpTimeline | RouteName.McpCalls | RouteName.McpServers | RouteName.McpTools | RouteName.McpConnect }>()

const TABS = [
  { id: RouteName.McpTimeline, label: 'Timeline', to: { name: RouteName.McpTimeline } },
  { id: RouteName.McpCalls, label: 'Calls', to: { name: RouteName.McpCalls } },
  { id: RouteName.McpServers, label: 'Servers', to: { name: RouteName.McpServers } },
  { id: RouteName.McpTools, label: 'Tools', to: { name: RouteName.McpTools } },
  { id: RouteName.McpConnect, label: 'Connect', to: { name: RouteName.McpConnect } }
]
</script>

<template>
  <Tabs
    as="link"
    class="mcp-tabs"
    :tabs="TABS"
    :current="current"
    label="MCP"
    test-prefix="mcp-tab-"
  />
</template>

<style lang="scss" scoped>
// On a phone too they stand in the row of the header, which is no higher.
.mcp-tabs {
  --tabs-h-phone: 28px;
}
</style>
