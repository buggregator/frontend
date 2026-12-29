<script lang="ts" setup>
import { storeToRefs } from 'pinia'
import { computed, ref, useId } from 'vue'
import { REST_API_URL } from '@/shared/lib/io/constants'
import { useSettingsStore } from '@/shared/stores'
import { AppButton, CodeSnippet, IconSvg, tabIdOf, Tabs } from '@/shared/ui'
import { agentSetups, TOKEN_VARIABLE } from './agent-commands'

// «Connect an agent»: one line that gives an AI agent this server's events
// over MCP (#14262). Nothing on a server that does not say how (before 2.24.0).
// `title-tag`: the heading level the place needs, h3 inside a guide.
const { titleTag = 'h3' } = defineProps<{ titleTag?: 'h2' | 'h3' }>()

const DOCS = 'https://docs.buggregator.dev/config/mcp.html'

const { mcp } = storeToRefs(useSettingsStore())
const isKnown = computed(() => ['on', 'off', 'token_required'].includes(mcp.value?.state ?? ''))
const needsToken = computed(() => mcp.value?.auth === 'token')

// The page's own address, not the host typed in the guide: that one is how the
// app sees the server, maybe from inside Docker; the agent runs beside the browser.
const setups = computed(() =>
  agentSetups(`${REST_API_URL.replace(/\/+$/, '')}${mcp.value?.path ?? ''}`, needsToken.value)
)
const picked = ref('claude')
const current = computed(() => setups.value.find((s) => s.id === picked.value) ?? setups.value[0])
const panelId = `${useId()}-agent`
</script>

<template>
  <section
    v-if="mcp && isKnown"
    class="connect-agent"
    :aria-labelledby="`${panelId}-title`"
    data-test="connect-agent"
  >
    <component
      :is="titleTag"
      :id="`${panelId}-title`"
      class="connect-agent__title"
    >
      Connect an agent
    </component>

    <p
      v-if="mcp.state === 'off'"
      class="connect-agent__text"
    >
      MCP is turned off on this server, by <code>MCP_ENABLED=false</code> or by
      <code>enabled: false</code> under <code>mcp</code> in <code>buggregator.yaml</code>. To let an
      AI agent in, remove that and restart the server.
    </p>
    <p
      v-else-if="mcp.state === 'token_required'"
      class="connect-agent__text"
    >
      This server has sign-in on, so an agent needs a token, and none is set yet. Whoever runs the
      server sets <code>MCP_AUTH_TOKEN</code> and restarts it.
    </p>

    <template v-else>
      <p class="connect-agent__text">
        Your AI agent can look into this server itself: errors, mails, logs, dumps.
        <template v-if="mcp.read_only">
          Here it can only look, not change anything (<code>MCP_READ_ONLY</code> is on).
        </template>
        <template v-else>
          It can also delete events and change mocks and rules; with
          <code>MCP_READ_ONLY=true</code> on the server it only looks.
        </template>
      </p>

      <Tabs
        class="connect-agent__tabs"
        :tabs="setups"
        :current="current.id"
        label="Agent"
        :panel-id="panelId"
        test-prefix="agent-"
        @select="picked = $event"
      />
      <div
        :id="panelId"
        role="tabpanel"
        :aria-labelledby="tabIdOf(panelId, current.id)"
        class="connect-agent__panel"
      >
        <template v-if="current.link">
          <AppButton
            variant="primary"
            size="form"
            :href="current.link"
            data-test="agent-cursor-add"
          >
            Add to Cursor
          </AppButton>
          <p class="connect-agent__hint">
            Cursor opens and asks before it adds the server. Or put it into the file yourself:
          </p>
        </template>
        <CodeSnippet
          :code="current.code"
          :title="current.file"
          :language="current.lang"
        />
        <p
          v-if="needsToken"
          class="connect-agent__hint"
        >
          <template v-if="current.id === 'claude'">
            Put the token in place of <code>&lt;MCP_AUTH_TOKEN&gt;</code>.
          </template>
          <template v-else>
            {{ current.label }} reads the token from the environment variable
            <code>{{ TOKEN_VARIABLE }}</code>: set it first.
          </template>
          Whoever runs this server has the token.
        </p>
        <p
          v-if="current.id === 'claude'"
          class="connect-agent__hint"
        >
          Run it in your app’s folder, or add <code>--scope user</code> to have it in every project.
          Then start a new session.
        </p>
        <p
          v-else-if="current.id === 'codex'"
          class="connect-agent__hint"
        >
          Run it in any folder, then start a new session.
        </p>
      </div>
    </template>

    <a
      class="connect-agent__docs"
      :href="DOCS"
      target="_blank"
      rel="noopener noreferrer"
    >MCP docs <IconSvg
      name="external"
      size="xs"
    /><span class="sr-only">
      (opens in a new tab)</span></a>
  </section>
</template>

<style lang="scss" scoped>
.connect-agent {
  @apply mt-8 pt-6 text-sm border-t border-gray-200 dark:border-gray-700;

  code {
    @apply font-mono text-gray-900 dark:text-gray-100;
    font-variant-ligatures: none;
    overflow-wrap: anywhere;
  }
}

.connect-agent__title {
  @apply m-0 text-base font-semibold text-gray-900 dark:text-gray-100;
}

.connect-agent__text {
  @apply m-0 mt-1.5 text-gray-600 dark:text-gray-400;
  max-width: 60ch;
}

.connect-agent__tabs,
.connect-agent__panel {
  @apply mt-4;
}

.connect-agent__hint {
  @apply m-0 my-2 text-xs text-gray-600 dark:text-gray-400;
}

.connect-agent__docs {
  @apply inline-block mt-3 text-[13px] font-medium;
  @apply text-blue-600 hover:text-blue-700 dark:text-blue-300 dark:hover:text-blue-200;
  @apply focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-blue-600 dark:focus-visible:ring-blue-400;
  @apply focus-visible:ring-offset-white dark:focus-visible:ring-offset-gray-800;

  @media (max-width: 639px) {
    @apply inline-flex items-center gap-1 min-h-[44px];
  }
}
</style>
