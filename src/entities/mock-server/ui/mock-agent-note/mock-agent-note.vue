<script lang="ts" setup>
import { storeToRefs } from 'pinia'
import { computed } from 'vue'
import { useSettingsStore } from '@/shared/stores'
import { CodeSnippet, IconSvg } from '@/shared/ui'
import { agentSentence } from '../../lib/mock-services'
import type { MockService } from '../../types'

// The same thing done by an AI agent: a sentence to copy. Without a service it
// asks for whatever the app calls.
type Props = { title: string; service?: MockService }
const props = defineProps<Props>()

const { ports } = storeToRefs(useSettingsStore())
const sentence = computed(() => agentSentence(props.service))
// The server names the port of MCP over HTTP only; the socket has none.
const isOn = computed(() => !!ports.value?.mcp)
</script>

<template>
  <section class="mock-agent-note">
    <h2 class="mock-agent-note__title">
      {{ title }}
    </h2>
    <CodeSnippet
      title="Say this to Claude Code, Cursor or Codex"
      :code="sentence"
      wrap
    />
    <p class="mock-agent-note__hint">
      The agent works through MCP.
      <template v-if="!isOn">
        If it is off, start Buggregator with <code>MCP_ENABLED=true</code>.
      </template>
      <a
        href="https://docs.buggregator.dev/config/mcp.html"
        target="_blank"
        rel="noopener noreferrer"
      >How to connect <IconSvg
        name="external"
        size="xs"
      /><span class="sr-only"> (opens in a new tab)</span></a>
    </p>
  </section>
</template>

<style lang="scss" scoped>
.mock-agent-note {
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-width: 760px;
}

.mock-agent-note__title {
  color: var(--text);
  font-size: 15px;
  font-weight: 600;
}

.mock-agent-note__hint {
  color: var(--text-3);
  font-size: 12.5px;
  line-height: 1.45;

  code {
    @apply font-mono;

    font-size: 12px;
  }

  a {
    color: var(--link);
    font-weight: 500;

    &:hover {
      text-decoration: underline;
    }
  }
}
</style>
