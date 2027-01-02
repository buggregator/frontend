<script lang="ts" setup>
import { computed } from 'vue'
import type { McpTimeline } from '@/entities/mcp'
import { RouteName } from '@/shared/types'

// Why the answers of the model are not on the line, and how to get them there.
const props = defineProps<{ timeline: McpTimeline }>()

const why = computed(() => props.timeline.model_why_not)
const reason = computed(() => {
  const { client } = props.timeline.run
  const isClaude = client?.name === 'claude-code'
  return why.value && {
    off: 'The module genai, which reads them, is switched off on this server.',
    no_id: `These calls do not say which answer of the model asked for them.${isClaude ? '' : ' Those of Claude Code do.'}`,
    not_seen: 'The requests of the agent to the model did not pass Buggregator, or were deleted. Send them through it, and they stand here between the calls.'
  }[why.value]
})
</script>

<template>
  <p class="no-model">
    Requests to the model are not on the line: here are the calls to MCP servers and what these servers sent to Buggregator.
    {{ reason }}
    <RouterLink
      v-if="why === 'not_seen'"
      :to="{ name: RouteName.LlmCalls }"
    >
      How to send them
    </RouterLink>
  </p>
</template>

<style lang="scss" scoped>
.no-model {
  color: var(--text-3);
  font-size: 12.5px;

  a {
    color: var(--link);

    @media (max-width: 767px) {
      display: inline-flex;
      align-items: center;
      min-height: 40px;
    }

    &:hover {
      text-decoration: underline;
    }
  }
}
</style>
