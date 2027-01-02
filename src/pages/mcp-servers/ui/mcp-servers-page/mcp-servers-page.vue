<script lang="ts" setup>
import { storeToRefs } from 'pinia'
import { computed, nextTick, useTemplateRef } from 'vue'
import { PageFrame } from '@/widgets/ui'
import { ServerDetail, ServerRow, countOf, useMcpApi, useMcpLive, type McpServerDetail } from '@/entities/mcp'
import { useOpened, usePicked, useShown } from '@/shared/lib/opened'
import { usePaneTitle } from '@/shared/lib/shell'
import { showToast } from '@/shared/lib/use-keyboard-nav'
import { useEventsStore } from '@/shared/stores'
import { RouteName } from '@/shared/types'
import { AppButton, SkeletonLoader, StatusPanel } from '@/shared/ui'
import { ListPanes, OpenedState } from '@/shared/ui/list-panes'
import { useMcpServers } from '../../lib'
import McpState from '../mcp-state.vue'
import McpTabs from '../mcp-tabs.vue'
import ServerForm from './server-form.vue'

// The MCP servers of the project: how each one is, why a program did not
// start; added, changed and removed here (#15061, design #14620).
usePaneTitle('MCP servers | Buggregator')

const { activeProjectKey } = storeToRefs(useEventsStore())
const api = useMcpApi()
const list = useMcpServers(activeProjectKey)
const { state, servers } = list
const { pickedId, linkTo, pick, close } = usePicked('server')
const { isWide, shownId } = useShown(pickedId, () => servers.value[0]?.id ?? '')
const open = useOpened(shownId, api.server)

const refresh = () => {
  list.refresh()
  open.refresh()
}
useMcpLive({ changed: refresh, project: () => activeProjectKey.value, also: ['mcp.server'] })

const failed = computed(() => servers.value.filter((s) => s.state === 'did_not_start').length)
const callsTo = computed(() => ({ name: RouteName.McpCalls, query: { server: open.detail.value?.name } }))

const toolsTo = computed(() => ({ name: RouteName.McpTools, query: { server: open.detail.value?.id } }))

const form = useTemplateRef<InstanceType<typeof ServerForm>>('form')
const onSaved = async (server: McpServerDetail) => {
  await list.refresh()
  if (pickedId.value === server.id) open.refresh()
  else pick(server.id)
}
const remove = async ({ id, name, calls: ofAgents, person_calls: ofPersons = 0, source }: McpServerDetail) => {
  const calls = ofAgents + ofPersons
  const withCalls = calls ? ` and its ${countOf(calls, 'call')}` : ''
  const back = source === 'tap' ? ' It shows up again when the agent starts it.' : ' The agent can no longer reach it through Buggregator.'
  if (!window.confirm(`Remove ${name}${withCalls}?${back} This cannot be undone.`)) return
  try {
    await api.deleteServer(id)
    if (pickedId.value) await close()
    await list.refresh()
    // The button is gone with its server: the focus goes to the list.
    await nextTick()
    const row = document.querySelector<HTMLElement>('[data-server][aria-current], [data-server]')
    ;(row ?? document.getElementById('main-content'))?.focus()
  } catch (e) {
    showToast(`Could not remove the server. ${e instanceof Error ? e.message : ''}`)
  }
}
const isEmpty = computed(() => state.value === 'ready' && !servers.value.length)
</script>

<template>
  <PageFrame
    title="MCP"
    heading="MCP servers"
  >
    <template #tabs>
      <McpTabs :current="RouteName.McpServers" />
    </template>
    <template
      v-if="state === 'ready'"
      #controls
    >
      <AppButton
        icon="plus"
        title="Add a server"
        aria-label="Add a server"
        data-test="mcp-server-add"
        @click="form?.open($event)"
      >
        <span class="header-word">Add a server</span>
      </AppButton>
    </template>

    <div class="rules-page">
      <McpState
        :state="state"
        what="the MCP servers"
        :error="list.error.value"
        @retry="list.load"
      />
      <StatusPanel
        v-if="isEmpty"
        title="No MCP server yet"
        text="Add one that has an address. One that is a program shows up by itself, once your agent starts it through Buggregator."
        action-label="Add a server"
        action-icon="plus"
        data-test="mcp-no-servers"
        @action="form?.open()"
      >
        <RouterLink
          class="mcp-servers__how"
          :to="{ name: RouteName.McpConnect }"
        >
          How to connect a program
        </RouterLink>
      </StatusPanel>

      <ListPanes
        v-else-if="state === 'ready' || state === 'loading'"
        row="data-server"
        :picked-id="pickedId"
        :shown-id="shownId"
        :is-wide="isWide"
        :is-loading="state === 'loading'"
        list-label="MCP servers"
        open-label="The open server"
        back-label="All servers"
        @close="close"
      >
        <template #list>
          <SkeletonLoader
            v-if="state === 'loading'"
            variant="card"
            :rows="4"
            aria-label="Loading MCP servers"
          />
          <template v-else>
            <header class="rules-page__ph">
              <h2>{{ countOf(servers.length, 'server') }}</h2>
              <span
                v-if="failed"
                class="mcp-servers__failed"
              >{{ failed }} did not start</span>
            </header>
            <div class="rules-page__scroll">
              <ServerRow
                v-for="server in servers"
                :key="server.id"
                :server="server"
                :to="linkTo(server.id)"
                :selected="server.id === shownId"
              />
            </div>
          </template>
        </template>

        <template #open>
          <ServerDetail
            v-if="open.detail.value"
            :key="open.detail.value.id"
            :server="open.detail.value"
            :calls-to="callsTo"
            :tools-to="toolsTo"
            @change="form?.open(undefined, open.detail.value)"
            @remove="remove(open.detail.value)"
          />
          <OpenedState
            v-else
            what="server"
            :state="state === 'loading' ? 'loading' : open.state.value"
            :is-deleted="open.isDeleted.value"
            :error="open.error.value"
            @retry="open.load"
          />
        </template>
      </ListPanes>
      <ServerForm
        ref="form"
        @saved="onSaved"
      />
    </div>
  </PageFrame>
</template>

<style lang="scss" scoped>
@use 'src/shared/ui/rule-kit/rule-page' as *;

.mcp-servers__failed {
  color: var(--err);
  font-size: 12.5px;
}

.mcp-servers__how {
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
</style>
