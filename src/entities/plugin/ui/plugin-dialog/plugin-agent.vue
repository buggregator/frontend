<script lang="ts" setup>
import { CodeSnippet, IconSvg } from '@/shared/ui'

// An AI agent writes the plugin: a sentence to copy, and the wait for the file.
defineProps<{ sentence: string }>()
</script>

<template>
  <p class="plugin-agent__lead">
    <slot />
  </p>
  <CodeSnippet
    class="plugin-agent__sentence"
    title="Say this to your AI agent"
    :code="sentence"
    wrap
  />
  <p class="plugin-agent__hint">
    The agent has to be connected to Buggregator over MCP.
    <a
      href="https://docs.buggregator.dev/config/mcp.html"
      target="_blank"
      rel="noopener noreferrer"
    >How to connect <IconSvg
      name="external"
      size="xs"
    /><span class="sr-only">
      (opens in a new tab)</span></a>
  </p>
  <p
    class="plugin-agent__wait"
    role="status"
  >
    <span
      class="plugin-agent__dot"
      aria-hidden="true"
    />
    Waiting for the plugin. It shows up here by itself once the agent saves it.
  </p>
  <p class="plugin-agent__hint">
    The agent gave you a text instead of saving it? Paste it under «By hand» to see the card.
  </p>
</template>

<style lang="scss" scoped>
// The window scrolls, the sentence is not squeezed.
.plugin-agent__sentence {
  flex: none;
}

.plugin-agent__lead {
  font-size: 13px;
}

.plugin-agent__hint {
  color: var(--text-3);
  font-size: 12.5px;

  a {
    color: var(--link);
    font-weight: 500;

    &:hover {
      text-decoration: underline;
    }
  }
}

.plugin-agent__wait {
  display: flex;
  align-items: baseline;
  gap: 8px;
  font-size: 13px;
}

.plugin-agent__dot {
  flex: none;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--info);
  animation: plugin-agent-wait 1.6s ease-in-out infinite;
}

@keyframes plugin-agent-wait {
  50% {
    opacity: 0.25;
  }
}

@media (prefers-reduced-motion: reduce) {
  .plugin-agent__dot {
    animation: none;
  }
}
</style>
