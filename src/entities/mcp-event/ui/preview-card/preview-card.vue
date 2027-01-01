<script lang="ts" setup>
import { computed } from 'vue'
import type { NormalizedEvent } from '@/shared/types'
import { PreviewCard } from '@/shared/ui'
import { mcpEventLink, mcpSummary } from '../../lib/mcp-event'
import type { McpPayload } from '../../types'

// A failed call of an agent, or a server that did not start.
const props = defineProps<{ event: NormalizedEvent<McpPayload> }>()
const summary = computed(() => mcpSummary(props.event.payload))
</script>

<template>
  <PreviewCard
    :event="event"
    :title="summary.title"
    :subtitle="summary.line"
  >
    <template #facts>
      <span>{{ summary.state }}</span>
      <RouterLink
        class="mcp-card__link"
        :to="mcpEventLink(event.payload)"
      >
        Open the {{ event.payload.kind === 'start' ? 'server' : 'call' }}
      </RouterLink>
    </template>
  </PreviewCard>
</template>

<style scoped>
.mcp-card__link {
  color: var(--link);
}
</style>
