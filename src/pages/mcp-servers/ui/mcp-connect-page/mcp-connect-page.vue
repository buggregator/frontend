<script lang="ts" setup>
import { computed, onMounted, shallowRef } from 'vue'
import { useSetupValues } from '@/widgets/ui'
import { useMcpApi, useMcpLive, type McpStatus } from '@/entities/mcp'
import { usePaneTitle } from '@/shared/lib/shell'
import { RouteName } from '@/shared/types'
import { CodeSnippet, CopyButton, SectionCard } from '@/shared/ui'
import { DiffLines, type DiffLine } from '@/shared/ui/diff-lines'
import { PlainTag } from '@/shared/ui/plain-tag'
import McpFrame from '../mcp-frame.vue'

// How to send the calls of an agent through Buggregator, and what is written
// down of them. Only what this server can do: servers with an address.
usePaneTitle('Connect an MCP server | Buggregator')

const api = useMcpApi()
const setup = useSetupValues()
// null: not known yet, or the server does not say.
const status = shallowRef<McpStatus | null>(null)
const read = async () => {
  status.value = await api.status().catch(() => status.value)
}
onMounted(read)
useMcpLive({ call: read, changed: read, project: () => undefined })

const EXAMPLE = 'http://127.0.0.1:18700/mcp'
const base = computed(
  () => status.value?.base_url || `http://${setup.values.value.host}:${setup.values.value.http_port}/mcp/`
)
const newLine = computed(() => `"url": "${base.value}shop"`)

const CONFIG = `mcp_debug:
  servers:
    - name: shop
      url: ${EXAMPLE}`
const agentLines = computed<DiffLine[]>(() => [
  { text: '"shop": {' },
  { text: '  "type": "http",' },
  { text: `  "url": "${EXAMPLE}"`, is: 'was' },
  { text: `  ${newLine.value}`, is: 'now' },
  { text: '}' }
])

// Where the binary sends what it saw: its default is this machine.
const origin = computed(() => base.value.replace(/\/mcp\/$/, ''))
const programLines = computed<DiffLine[]>(() => [
  { text: '"files": {' },
  { text: '  "command": "node",', is: 'was' },
  { text: '  "args": ["files.mjs"]', is: 'was' },
  { text: '  "command": "buggregator",', is: 'now' },
  { text: `  "args": ["mcp-tap", "-name", "files", "-to", "${origin.value}", "--", "node", "files.mjs"]`, is: 'now' },
  { text: '}' }
])

const SECRETS = [
  {
    what: 'Hidden before saving',
    text: 'In the calls: Authorization, Cookie, keys in the address, fields token, password, secret, api_key',
    tag: 'for sure',
    tone: 'ok'
  },
  {
    what: 'The address of a server you add by hand',
    text: 'Stored whole, a key in it included: Buggregator needs it to connect. The pages and the API show it as ***',
    tag: 'stored',
    tone: 'warn'
  },
  { what: 'Keys inside plain text', text: 'By their known beginnings: sk-, ghp_', tag: 'not always', tone: 'warn' },
  {
    what: 'Names, addresses, mail in answers',
    text: 'Cannot be recognised. Keep only the names of the calls instead',
    tag: 'not caught',
    tone: 'err'
  }
] as const
const keepsNames = computed(() => status.value?.content === 'names')
</script>

<template>
  <McpFrame
    :current="RouteName.McpConnect"
    heading="Connect an MCP server"
  >
    <div class="mcp-connect">
      <header>
        <h2 class="mcp-connect__title">
          Connect your agent
        </h2>
        <p class="mcp-connect__lead">
          An MCP server has an address (HTTP), or is a program your agent starts (stdio). The code of the server does not change.
        </p>
      </header>

      <SectionCard title="1. Tell Buggregator where the server lives">
        <div class="mcp-connect__stack">
          <p>
            <RouterLink :to="{ name: RouteName.McpServers }">
              Add it on the page «Servers»
            </RouterLink>
            or write it into the settings of Buggregator:
          </p>
          <CodeSnippet
            :code="CONFIG"
            title="buggregator.yaml"
            language="yaml"
          />
          <p class="mcp-connect__dim">
            After a change of the file restart Buggregator. If it runs in Docker and the MCP server on your machine, write
            <code>host.docker.internal</code> in place of <code>127.0.0.1</code>.
          </p>
        </div>
      </SectionCard>

      <SectionCard
        title="2. Give your agent the new address"
        flush
      >
        <DiffLines
          :lines="agentLines"
          label="Settings of the agent, for example .mcp.json"
        />
        <div class="mcp-connect__foot">
          <CopyButton
            :text="newLine"
            label="Copy the new line"
          />
          <span class="mcp-connect__dim">Then start the agent again. The keys stay where they are.</span>
        </div>
      </SectionCard>

      <SectionCard
        title="A server that is a program"
        flush
      >
        <DiffLines
          :lines="programLines"
          label="Settings of the agent for a program, for example .mcp.json"
        />
        <p class="mcp-connect__dim mcp-connect__foot">
          <span>
            Put <code>buggregator mcp-tap</code> before its command, on the machine of the agent.
            The talk goes on as it is, also with Buggregator off. If the program does not start, the page «Servers» says why.
          </span>
        </p>
      </SectionCard>

      <SectionCard
        title="What happens to secrets"
        flush
      >
        <ul class="mcp-connect__rows">
          <li
            v-for="row in SECRETS"
            :key="row.what"
          >
            <div>
              <b>{{ row.what }}</b>
              <p class="mcp-connect__dim">
                {{ row.text }}
              </p>
            </div>
            <PlainTag :tone="row.tone">
              {{ row.tag }}
            </PlainTag>
          </li>
          <li v-if="status?.enabled">
            <div>
              <b>Contents of the calls</b>
              <p class="mcp-connect__dim">
                <template v-if="keepsNames">
                  Only names, times and sizes are written down.
                </template>
                <template v-else>
                  To keep only names, times and sizes, set <code>content: names</code> under
                  <code>mcp_debug</code> or for one server
                </template>
              </p>
            </div>
            <PlainTag data-test="mcp-content">
              {{ keepsNames ? 'not kept' : 'kept' }}
            </PlainTag>
          </li>
        </ul>
        <CodeSnippet
          code="POST /mcp
Authorization: Bearer ***
Mcp-Name: find_orders"
          title="A saved request"
          language="http"
          :copyable="false"
        />
      </SectionCard>

      <p
        v-if="status"
        class="mcp-connect__wait"
        role="status"
      >
        <template v-if="!status.enabled">
          The MCP debugger is switched off on this server: the module mcp-debug.
        </template>
        <template v-else-if="status.last_call_at">
          Calls have come. <RouterLink :to="{ name: RouteName.McpCalls }">
            Open them
          </RouterLink>
        </template>
        <template v-else>
          Waiting for the first call. This page sees it by itself.
        </template>
      </p>
    </div>
  </McpFrame>
</template>

<style lang="scss" scoped>
.mcp-connect {
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 100%;
  max-width: 820px;
  margin: 0 auto;
  padding: 14px 16px 28px;
  color: var(--text);
  font-size: 13px;

  code {
    @apply font-mono;

    font-size: 12px;
  }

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

  @media (max-width: 767px) {
    padding: 12px 12px 20px;
  }
}

.mcp-connect__title {
  font-size: 17px;
  font-weight: 600;
}

.mcp-connect__lead,
.mcp-connect__wait {
  color: var(--text-2);
}

.mcp-connect__stack {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.mcp-connect__dim {
  color: var(--text-3);
  font-size: 12.5px;
}

.mcp-connect__foot {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 12px;
  align-items: center;
  padding: 8px 14px;
  border-top: 1px solid var(--edge);
}

.mcp-connect__rows {
  border-bottom: 1px solid var(--edge);

  li {
    display: flex;
    gap: 14px;
    align-items: center;
    justify-content: space-between;
    padding: 6px 14px;
  }

  li + li {
    border-top: 1px solid var(--edge);
  }

  b {
    font-weight: 600;
  }
}
</style>
