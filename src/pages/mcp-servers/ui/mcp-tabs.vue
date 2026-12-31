<script lang="ts" setup>
import { RouteName } from '@/shared/types'
import { Tabs } from '@/shared/ui'

// The pages of the MCP section, for a look that draws the tabs a page gives.
defineProps<{ current: RouteName.McpCalls | RouteName.McpConnect }>()

const TABS = [
  { id: RouteName.McpCalls, label: 'Calls', to: { name: RouteName.McpCalls } },
  { id: RouteName.McpConnect, label: 'Connect', to: { name: RouteName.McpConnect } }
]
</script>

<template>
  <Tabs
    as="link"
    :tabs="TABS"
    :current="current"
    label="MCP"
    test-prefix="mcp-tab-"
  />
</template>
