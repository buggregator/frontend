<script lang="ts" setup>
import { computed } from 'vue'
import type { NormalizedEvent } from '@/shared/types'
import { AppButton, EventView } from '@/shared/ui'
import { mcpEventLink, mcpSummary } from '../../lib/mcp-event'
import type { McpPayload } from '../../types'

// The page of the card: in short what failed, and the way to all of it.
const props = defineProps<{ event: NormalizedEvent<McpPayload> }>()
const summary = computed(() => mcpSummary(props.event.payload))
</script>

<template>
  <EventView
    :type="event.type"
    :title="summary.title"
    :sections="[]"
  >
    <template #facts>
      <span>{{ [summary.state, summary.line].filter(Boolean).join(', ') }}</span>
      <AppButton
        variant="primary"
        icon="arrow-right"
        :to="mcpEventLink(event.payload)"
        data-test="mcp-event-open"
      >
        Open the {{ event.payload.kind === 'start' ? 'server' : 'call' }}
      </AppButton>
    </template>
  </EventView>
</template>
