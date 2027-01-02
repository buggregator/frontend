<script lang="ts" setup>
import { storeToRefs } from 'pinia'
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { PageFrame } from '@/widgets/ui'
import { CallDetail, CallInside, isOpen, RunCalls, useMcpApi, useMcpLive } from '@/entities/mcp'
import { useShown } from '@/shared/lib/opened'
import { usePaneTitle } from '@/shared/lib/shell'
import { showToast } from '@/shared/lib/use-keyboard-nav'
import { useEventsStore } from '@/shared/stores'
import { RouteName } from '@/shared/types'
import { AppButton, EventNote, SkeletonLoader, StatusPanel } from '@/shared/ui'
import { ListPanes, OpenedState } from '@/shared/ui/list-panes'
import { NO_FILTERS, useAnswerFile, useCallInside, useMcpCall, useMcpQuery, useMcpRuns, useRepeat, useServiceCalls } from '../../lib'
import McpState from '../mcp-state.vue'
import McpTabs from '../mcp-tabs.vue'
import McpCallsFilters from './mcp-calls-filters.vue'
import RepeatCall from './repeat-call.vue'
import ServiceCalls from './service-calls.vue'

// The calls agents make to MCP servers (#14798, design #14620): on the left the
// runs with their calls, on the right the open one. The filters and the open
// call are in the address.
usePaneTitle('MCP | Buggregator')

const { activeProjectKey } = storeToRefs(useEventsStore())
const { callId, isRepeating, filters, isNarrowed, search, setFilters, linkTo, repeatLink, closeCall } = useMcpQuery()
const list = useMcpRuns(filters, activeProjectKey)
const { state, runs, status } = list
const service = useServiceCalls(computed(() => filters.value.server), activeProjectKey)

// ---- the open call ------------------------------------------------------------
// Beside the list there is room for one: the newest, until the person picks.
const firstId = ref('')
watch(state, () => {
  firstId.value = state.value === 'ready' ? (runs.value[0]?.calls[0]?.id ?? '') : ''
})
const { isWide, shownId } = useShown(callId, () => firstId.value)
const open = useMcpCall(shownId)

const inside = useCallInside(shownId, activeProjectKey)
const serverTo = computed(() => ({ name: RouteName.McpServers, query: { server: open.detail.value?.call.server.id } }))
const timelineTo = computed(() => {
  const call = open.detail.value?.call
  return { name: RouteName.McpTimeline, query: { run: call?.run_id, call: call?.id } }
})

// ---- making it once more -------------------------------------------------------
const repeat = useRepeat(computed(() => (isRepeating.value ? open.detail.value : null)), activeProjectKey, computed(() => status.value?.base_url))
// An agent still waits for an open one; what is no call of a tool has nothing to repeat.
const repeatTo = computed(() => {
  const { call, repeat: can } = open.detail.value ?? {}
  return call && can && !call.service && !isOpen(call) ? repeatLink(call.id) : undefined
})
// The link that was pressed is gone: the focus goes to the name of the call.
const openedCall = useTemplateRef<{ $el: HTMLElement }>('openedCall')
watch(isRepeating, async () => {
  await nextTick()
  if (document.activeElement === document.body) openedCall.value?.$el.querySelector?.<HTMLElement>('h2')?.focus()
}, { flush: 'post' })

// ---- live ---------------------------------------------------------------------
useMcpLive({
  call: (call, run) => {
    list.put(call, run)
    service.put(call)
    open.put(call)
    repeat.toolCall.put(call)
  },
  changed: () => {
    list.refresh()
    service.refresh()
    open.refresh()
    repeat.toolCall.sent.refresh()
  },
  project: () => activeProjectKey.value
})

// Every server seen since the page was opened: a filter hides the others.
const servers = ref<string[]>([])
watch(runs, () => {
  servers.value = [...new Set([...servers.value, ...runs.value.flatMap((r) => r.servers)])].sort()
})

// ---- actions ------------------------------------------------------------------
const api = useMcpApi()
const clearCalls = async () => {
  const where = activeProjectKey.value ? 'this project' : 'every project'
  if (!window.confirm(`Delete all MCP calls in ${where}? This cannot be undone.`)) return
  try {
    await api.clear(activeProjectKey.value)
    if (callId.value) await closeCall()
    await list.load()
    service.load()
  } catch (e) {
    showToast(`Could not delete the calls. ${e instanceof Error ? e.message : ''}`)
  }
}

const { isSaving, save } = useAnswerFile()

const hasPage = computed(() => state.value === 'ready' || state.value === 'loading')
</script>

<template>
  <PageFrame title="MCP">
    <template #tabs>
      <McpTabs :current="RouteName.McpCalls" />
    </template>
    <template
      v-if="state === 'ready'"
      #controls
    >
      <AppButton
        icon="trash-bin"
        variant="danger"
        title="Delete all MCP calls"
        aria-label="Delete all MCP calls"
        data-test="mcp-clear"
        @click="clearCalls"
      >
        <span class="header-word">Clear</span>
      </AppButton>
    </template>

    <div class="rules-page">
      <McpState
        :state="state"
        what="the MCP calls"
        :error="list.error.value"
        @retry="list.load"
      />

      <ListPanes
        v-if="hasPage"
        row="data-call"
        :picked-id="callId"
        :shown-id="shownId"
        :is-wide="isWide"
        :is-loading="state === 'loading'"
        list-label="MCP calls"
        open-label="The open call"
        back-label="All calls"
        @close="closeCall"
      >
        <template #list>
          <McpCallsFilters
            v-model:search="search"
            :filters="filters"
            :servers="servers"
            :slow-ms="status?.slow_ms ?? 5000"
            @change="setFilters"
          />
          <div class="rules-page__scroll">
            <SkeletonLoader
              v-if="state === 'loading'"
              variant="card"
              :rows="6"
              aria-label="Loading MCP calls"
            />
            <template v-else>
              <EventNote
                v-if="status?.dropped"
                tone="warn"
                class="mcp-calls__note"
              >
                {{ status.dropped.toLocaleString('en-US') }} messages came too fast and were not written down.
                The agent got them all.
              </EventNote>
              <RunCalls
                v-for="run in runs"
                :key="run.id"
                :run="run"
                :open-id="shownId"
                :link-to="linkTo"
                :is-loading-more="list.loadingRun.value === run.id"
                @more="list.loadCalls(run.id)"
              />
              <StatusPanel
                v-if="!runs.length && isNarrowed"
                compact
                title="Nothing matches"
                text="No call fits this search and these filters."
                action-label="Show all calls"
                @action="setFilters(NO_FILTERS)"
              />
              <StatusPanel
                v-else-if="!runs.length"
                compact
                title="No calls here yet"
                text="They show up by themselves, the moment your agent calls a tool."
              />
              <AppButton
                v-if="list.hasMore.value"
                class="mcp-calls__more"
                :busy="list.isLoadingMore.value"
                @click="list.loadMore"
              >
                {{ list.isLoadingMore.value ? 'Loading…' : 'Show older calls' }}
              </AppButton>
              <p
                v-if="list.error.value"
                class="mcp-calls__error"
                role="alert"
              >
                {{ list.error.value }}
              </p>
              <ServiceCalls
                v-model:open="service.isOpen.value"
                :calls="service.calls.value"
                :state="service.state.value"
                :has-more="!!service.next.value"
                :open-id="shownId"
                :link-to="linkTo"
                @more="service.loadMore"
                @retry="service.load"
              />
            </template>
          </div>
        </template>

        <template #open>
          <RepeatCall
            v-if="isRepeating && open.detail.value"
            ref="openedCall"
            :detail="open.detail.value"
            :repeat="repeat"
            :base-url="status?.base_url"
            :back-to="linkTo(open.detail.value.call.id)"
            :is-saving="isSaving"
            @download="save(shownId)"
          />
          <CallDetail
            v-else-if="open.detail.value"
            ref="openedCall"
            :key="open.detail.value.call.id"
            :detail="open.detail.value"
            :link-to="linkTo"
            :is-saving="isSaving"
            :server-to="serverTo"
            :repeat-to="repeatTo"
            @download="save(shownId)"
          >
            <template #inside>
              <CallInside
                v-if="!open.detail.value.call.service"
                :inside="inside.detail.value"
                :error="inside.error.value"
                :is-open="isOpen(open.detail.value.call)"
                :timeline-to="timelineTo"
                @retry="inside.load"
              />
            </template>
          </CallDetail>
          <OpenedState
            v-else
            what="call"
            :state="state === 'loading' ? 'loading' : open.state.value"
            :is-deleted="open.isDeleted.value"
            :error="open.error.value"
            @retry="open.load"
          />
        </template>
      </ListPanes>
    </div>
  </PageFrame>
</template>

<style lang="scss" scoped>
@use 'src/shared/ui/rule-kit/rule-page' as *;

.mcp-calls__note {
  margin: 0 14px 10px;
}

.mcp-calls__more {
  margin: 10px 14px;
}

.mcp-calls__error {
  padding: 8px 14px;
  color: var(--err);
  font-size: 12.5px;
}
</style>
