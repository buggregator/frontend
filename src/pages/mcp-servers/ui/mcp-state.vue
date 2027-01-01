<script lang="ts" setup>
import { RouteName } from '@/shared/types'
import { StatusPanel } from '@/shared/ui'

// Why an MCP page has nothing to show. `what`: what could not be loaded.
defineProps<{ state: string; what: string; error: string }>()
const emit = defineEmits<{ retry: [] }>()

const HOW = { name: RouteName.McpConnect }
</script>

<template>
  <StatusPanel
    v-if="state === 'error'"
    tone="error"
    :title="`Could not load ${what}`"
    :text="error"
    action-label="Try again"
    @action="emit('retry')"
  />
  <StatusPanel
    v-else-if="state === 'unsupported'"
    title="This server has no MCP debugger"
    text="It came with a newer Buggregator server. Update the server to see the calls of your agent."
  />
  <StatusPanel
    v-else-if="state === 'off'"
    title="The MCP debugger is switched off"
    text="Whoever runs this server switched off the module mcp-debug. Switch it on and restart the server."
  />
  <StatusPanel
    v-else-if="state === 'empty'"
    title="No MCP server has been seen yet"
    text="Send the calls of your agent through Buggregator, and they show up here by themselves."
    action-label="How to connect"
    action-icon="book"
    :action-to="HOW"
    data-test="mcp-empty"
  />
</template>
