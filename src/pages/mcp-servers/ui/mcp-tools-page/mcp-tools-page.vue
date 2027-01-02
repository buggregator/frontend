<script lang="ts" setup>
import { useDebounceFn } from '@vueuse/core'
import { storeToRefs } from 'pinia'
import { computed, ref, watch } from 'vue'
import { PageFrame } from '@/widgets/ui'
import { EntryDetail, isOpen, listEntries, useMcpLive } from '@/entities/mcp'
import { useShown } from '@/shared/lib/opened'
import { usePaneTitle } from '@/shared/lib/shell'
import { useEventsStore } from '@/shared/stores'
import { RouteName } from '@/shared/types'
import { SkeletonLoader, StatusPanel } from '@/shared/ui'
import { ListPanes, OpenedState } from '@/shared/ui/list-panes'
import { useListedTool, useMcpLists, useMcpServers, useServerKey, useToolCall, useToolsQuery } from '../../lib'
import McpState from '../mcp-state.vue'
import McpTabs from '../mcp-tabs.vue'
import { ToolCaller } from '../tool-caller'
import ToolsList from './tools-list.vue'

// What the MCP servers offer, and calling a tool without an agent (#15062,
// design #14620). Whose, which list and what is open are in the address.
usePaneTitle('MCP tools | Buggregator')

const { activeProjectKey } = storeToRefs(useEventsStore())
const address = useToolsQuery()
const { kind, name } = address
const list = useMcpServers(activeProjectKey)
const { servers } = list
const state = computed(() => (list.state.value === 'ready' && !servers.value.length ? 'empty' : list.state.value))

// Nobody picked a server: the first with tools, and it stays when their order changes.
const firstServer = ref('')
watch(servers, (all) => {
  if (all.some(({ id }) => id === firstServer.value)) return
  firstServer.value = (all.find(({ tools }) => tools) ?? all[0])?.id ?? ''
}, { immediate: true })
const serverId = computed(() => address.serverId.value || firstServer.value)
const server = computed(() => servers.value.find(({ id }) => id === serverId.value))

const opened = useMcpLists(serverId)
const lists = opened.detail
const entries = computed(() => (lists.value ? listEntries(lists.value, kind.value) : []))
// The same with what is open beside the list: the order changes with every call of an agent.
const firstName = ref('')
watch([entries, kind, serverId], () => {
  if (!entries.value.some(({ id }) => id === firstName.value)) firstName.value = entries.value[0]?.id ?? ''
}, { immediate: true, flush: 'sync' })
const { isWide, shownId } = useShown(name, () => firstName.value)
const entry = computed(() => entries.value.find(({ id }) => id === shownId.value))

const tool = computed(() => (kind.value === 'tools' ? lists.value?.tools.data.find((t) => t.name === shownId.value) : undefined))
const toolCall = useToolCall(useListedTool(serverId, tool))
const serverKey = useServerKey(serverId, computed(() => server.value?.target))

// The use of a tool is counted by the server: read again when agents pause.
const recount = useDebounceFn(opened.refresh, 1000)
useMcpLive({
  call: (call) => {
    toolCall.put(call)
    if (call.server.id === serverId.value && call.source === 'agent' && !isOpen(call)) recount()
  },
  changed: () => {
    list.refresh()
    opened.refresh()
    toolCall.sent.refresh()
  },
  project: () => activeProjectKey.value,
  also: ['mcp.server']
})

const linkTo = (id: string) => address.linkTo(serverId.value, id)
const callsTo = computed(() => ({ name: RouteName.McpCalls, query: { server: server.value?.name, q: shownId.value } }))
const ONE = { tools: 'tool', resources: 'resource', prompts: 'prompt' } as const
</script>

<template>
  <PageFrame
    title="MCP"
    heading="MCP tools"
  >
    <template #tabs>
      <McpTabs :current="RouteName.McpTools" />
    </template>

    <div class="rules-page">
      <McpState
        :state="state"
        what="the MCP servers"
        :error="list.error.value"
        @retry="list.load"
      />
      <ListPanes
        v-if="state === 'ready' || state === 'loading'"
        row="data-tool"
        :picked-id="name"
        :shown-id="shownId"
        :is-wide="isWide"
        :is-loading="state === 'loading' || opened.state.value === 'loading'"
        list-label="What the server offers"
        :open-label="`The open ${ONE[kind]}`"
        :back-label="`All ${kind}`"
        @close="address.close"
      >
        <template #list>
          <ToolsList
            v-if="lists"
            :servers="servers"
            :server-id="serverId"
            :kind="kind"
            :lists="lists"
            :entries="entries"
            :shown-id="shownId"
            :link-to="linkTo"
            :asking="opened"
            :server-key="serverKey"
            @server="address.pickServer"
            @kind="address.pickKind(serverId, $event)"
          />
          <StatusPanel
            v-else-if="opened.state.value === 'error'"
            compact
            :tone="opened.isDeleted.value ? 'empty' : 'error'"
            :title="opened.isDeleted.value ? 'No such server' : 'Could not load the lists'"
            :text="opened.isDeleted.value ? 'It was removed, or this Buggregator server is too old to show its tools.' : opened.error.value"
            :action-label="opened.isDeleted.value ? 'Show another server' : 'Try again'"
            @action="opened.isDeleted.value ? address.pickServer('') : opened.load()"
          />
          <SkeletonLoader
            v-else
            variant="card"
            :rows="5"
            aria-label="Loading what the server offers"
          />
        </template>

        <template #open>
          <EntryDetail
            v-if="entry"
            :entry="entry"
            :calls-to="callsTo"
          >
            <ToolCaller
              v-if="tool"
              :tool-call="toolCall"
              :server-key="serverKey"
              :can="lists?.tools.call"
            />
          </EntryDetail>
          <OpenedState
            v-else
            :what="ONE[kind]"
            :state="name && lists ? 'error' : opened.state.value === 'loading' || state === 'loading' ? 'loading' : 'none'"
            :is-deleted="!!lists"
            :error="opened.error.value"
          />
        </template>
      </ListPanes>
    </div>
  </PageFrame>
</template>

<style lang="scss" scoped>
@use 'src/shared/ui/rule-kit/rule-page' as *;
</style>
