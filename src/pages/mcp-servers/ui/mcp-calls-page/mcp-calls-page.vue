<script lang="ts" setup>
import { storeToRefs } from 'pinia'
import { computed, nextTick, ref, watch } from 'vue'
import { PageFrame } from '@/widgets/ui'
import { CallDetail, RunCalls, useMcpApi, useMcpLive } from '@/entities/mcp'
import { usePaneTitle, useRoomFor } from '@/shared/lib/shell'
import { showToast } from '@/shared/lib/use-keyboard-nav'
import { useRowKeys } from '@/shared/lib/use-row-keys'
import { useEventsStore } from '@/shared/stores'
import { RouteName } from '@/shared/types'
import { AppButton, EventNote, PageSide, SkeletonLoader, StatusPanel } from '@/shared/ui'
import { NO_FILTERS, useMcpCall, useMcpQuery, useMcpRuns, useServiceCalls } from '../../lib'
import McpTabs from '../mcp-tabs.vue'
import McpCallsFilters from './mcp-calls-filters.vue'
import ServiceCalls from './service-calls.vue'

// The calls agents make to MCP servers (#14798, design #14620): on the left the
// runs with their calls, on the right the open one. The filters and the open
// call are in the address.
usePaneTitle('MCP | Buggregator')

const { activeProjectKey } = storeToRefs(useEventsStore())
const { callId, filters, isNarrowed, search, setFilters, linkTo, closeCall } = useMcpQuery()
const list = useMcpRuns(filters, activeProjectKey)
const { state, runs, status } = list
const service = useServiceCalls(computed(() => filters.value.server), activeProjectKey)

// ---- the open call ------------------------------------------------------------
// Beside the list there is room for one: the newest, until the person picks.
const isWide = useRoomFor({ pane: 1024, window: 1024 })
const firstId = ref('')
watch(state, () => {
  firstId.value = state.value === 'ready' ? (runs.value[0]?.calls[0]?.id ?? '') : ''
})
const shownId = computed(() => callId.value || (isWide.value ? firstId.value : ''))
const open = useMcpCall(shownId)

const left = ref<HTMLElement | null>(null)
const right = ref<HTMLElement | null>(null)
useRowKeys(left, '[data-call]')
const rowOf = (id: string) =>
  Array.from(left.value?.querySelectorAll<HTMLElement>('[data-call]') ?? []).find((row) => row.dataset.call === id)
// A link to a call further down: its row is in sight too.
watch(state, () => {
  if (state.value === 'ready' && callId.value) rowOf(callId.value)?.scrollIntoView?.({ block: 'nearest' })
}, { flush: 'post' })

// One pane at a time: the focus goes along, there and back.
watch(callId, async (id, before) => {
  if (isWide.value) return
  await nextTick()
  if (id) right.value?.focus({ preventScroll: true })
  // The row is gone, or was never in the list: the list.
  else (rowOf(before) ?? left.value)?.focus()
})
watch(shownId, () => right.value?.scrollTo?.({ top: 0 }))

// ---- live ---------------------------------------------------------------------
useMcpLive({
  call: (call, run) => {
    list.put(call, run)
    service.put(call)
    open.put(call)
  },
  changed: () => {
    list.refresh()
    service.refresh()
    open.refresh()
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

const isSaving = ref(false)
const saveAnswer = async () => {
  const id = shownId.value
  isSaving.value = true
  try {
    const url = URL.createObjectURL(await api.answer(id))
    Object.assign(document.createElement('a'), { href: url, download: `mcp-answer-${id}.txt` }).click()
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
  } catch (e) {
    showToast(`Could not load the answer. ${e instanceof Error ? e.message : ''}`)
  } finally {
    isSaving.value = false
  }
}

const HOW = { name: RouteName.McpConnect }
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
      <StatusPanel
        v-if="state === 'error'"
        tone="error"
        title="Could not load the MCP calls"
        :text="list.error.value"
        action-label="Try again"
        @action="list.load"
      />
      <StatusPanel
        v-else-if="state === 'unsupported'"
        title="This server has no MCP debugger"
        text="It came with a newer Buggregator server. Update the server to see the calls of your agent."
      />
      <StatusPanel
        v-else-if="state === 'off'"
        title="The MCP debugger is switched off"
        text="Whoever runs this server switched off the module mcp-debug. Switch it on and restart the server."
      />
      <StatusPanel
        v-else-if="state === 'empty'"
        title="No MCP server has been seen yet"
        text="Send the calls of your agent through Buggregator, and they show up here by themselves."
        action-label="How to connect"
        action-icon="book"
        :action-to="HOW"
        data-test="mcp-empty"
      />

      <div
        v-show="hasPage"
        class="rules-page__panes"
        :data-show="callId ? 'right' : 'rules'"
      >
        <PageSide v-if="hasPage">
          <section
            ref="left"
            class="rules-page__left mcp-calls__left"
            aria-label="MCP calls"
            tabindex="-1"
            :aria-busy="state === 'loading'"
          >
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
          </section>
        </PageSide>

        <section
          ref="right"
          class="rules-page__right mcp-calls__right"
          aria-label="The open call"
          tabindex="-1"
        >
          <AppButton
            v-if="!isWide"
            variant="quiet"
            icon="arrow-left"
            class="mcp-calls__back"
            data-test="mcp-back"
            @click="closeCall"
          >
            All calls
          </AppButton>
          <CallDetail
            v-if="open.detail.value"
            :key="open.detail.value.call.id"
            :detail="open.detail.value"
            :link-to="linkTo"
            :is-saving="isSaving"
            @download="saveAnswer"
          />
          <SkeletonLoader
            v-else-if="open.state.value === 'loading' || state === 'loading'"
            variant="card"
            :rows="4"
            aria-label="Loading the call"
          />
          <StatusPanel
            v-else-if="open.state.value === 'error'"
            compact
            :tone="open.isDeleted.value ? 'empty' : 'error'"
            :title="open.isDeleted.value ? 'No such call' : 'Could not load the call'"
            :text="open.isDeleted.value ? 'It was deleted, or made room for newer ones.' : open.error.value"
            :action-label="open.isDeleted.value ? '' : 'Try again'"
            @action="open.load"
          />
          <StatusPanel
            v-else
            compact
            title="No call is open"
            text="Pick one in the list."
          />
        </section>
      </div>
    </div>
  </PageFrame>
</template>

<style lang="scss" scoped>
@use 'src/shared/ui/rule-kit/rule-page' as *;

.mcp-calls__left {
  &:focus {
    outline: none;
  }

  // The list ends with a line, and nothing more.
  .rules-page__scroll {
    border-bottom: 1px solid var(--edge);
  }
}

.mcp-calls__right {
  gap: 12px;
  padding: 14px 16px 24px;
  overflow: auto;

  > * {
    flex: none;
  }

  &:focus {
    outline: none;
  }

  @media (max-width: 1023px) {
    padding: 4px 12px 20px;
  }
}

.mcp-calls__back {
  align-self: flex-start;
}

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
