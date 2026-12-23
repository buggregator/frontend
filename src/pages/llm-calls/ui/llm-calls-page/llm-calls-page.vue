<script lang="ts" setup>
import { useMediaQuery, useTitle } from '@vueuse/core'
import { storeToRefs } from 'pinia'
import { computed, nextTick, ref } from 'vue'
import { LayoutBase, LayoutSidebar, SetupGuide } from '@/widgets/ui'
import {
  CallTable,
  ModelTable,
  onGenAIStored,
  runRefOf,
  TotalsStrip,
  useGenAIApi
} from '@/entities/genai'
import { showToast } from '@/shared/lib/use-keyboard-nav'
import { useEventsStore } from '@/shared/stores'
import {
  IconSvg,
  SearchBar,
  SkeletonLoader,
  StatusPanel
} from '@/shared/ui'
import {
  NO_FILTERS,
  useCallDetail,
  useLlmCalls,
  useLlmQuery
} from '../../lib'
import { CallPanel } from '../call-panel'
import LlmCallsHeader from './llm-calls-header.vue'

// Calls to language models (#11708, design #11706 A): a table with totals, a
// call opens beside it. Filters, the open call and its tab are in the URL.
useTitle('LLM calls | Buggregator')

const { activeProjectKey } = storeToRefs(useEventsStore())

const { filters, search, setFilters, callId, tab, openCall, setTab } = useLlmQuery()
const {
  state,
  error,
  rows,
  total,
  totals,
  newIds,
  pendingCount,
  hasMore,
  isLoadingMore,
  load,
  refresh,
  showPending,
  loadMore
} = useLlmCalls(filters, activeProjectKey)
const {
  state: callState,
  error: callError,
  detail,
  run,
  reload: reloadCall,
  refresh: refreshCall
} = useCallDetail(callId)

const showEverything = () => setFilters({ ...NO_FILTERS, window: 'all' })

// ---- live ---------------------------------------------------------------------
const body = ref<HTMLElement | null>(null)
const scroller = () => body.value?.closest('main')
// Reading further down: new rows on top would push the page away.
onGenAIStored(
  () => {
    refresh((scroller()?.scrollTop ?? 0) > 40)
    refreshCall()
  },
  () => activeProjectKey.value
)
const toNewCalls = async () => {
  showPending()
  await nextTick()
  scroller()?.scrollTo({ top: 0 })
  body.value?.querySelector<HTMLElement>('[data-call-id] button')?.focus({ preventScroll: true })
}

// ---- the open call ------------------------------------------------------------
const isWide = useMediaQuery('(min-width: 1280px)')
const isPhone = useMediaQuery('(max-width: 767px)')
const isBeside = computed(() => !!callId.value && isWide.value)
const layout = computed(() => {
  if (isPhone.value) return 'phone'
  return isBeside.value ? 'narrow' : 'full'
})

const row = computed(() => rows.value.find((c) => c.id === callId.value) ?? null)
const index = computed(() => (row.value ? rows.value.indexOf(row.value) : -1))
const step = (delta: 1 | -1) => openCall(rows.value[index.value + delta].id)
const runIds = computed(() =>
  callId.value && tab.value === 'run' ? (run.value?.calls.map((c) => c.id) ?? []) : []
)

const closeCall = async () => {
  const id = callId.value
  await openCall('')
  await nextTick()
  // Back to the row the panel was opened from.
  Array.from(body.value?.querySelectorAll<HTMLElement>('[data-call-id]') ?? [])
    .find((el) => el.dataset.callId === id)
    ?.querySelector('button')
    ?.focus()
}
const showOnlyRun = () => {
  const only = detail.value && runRefOf(detail.value)
  if (only) setFilters({ ...NO_FILTERS, window: 'all', [only.kind]: only.id })
}

// ---- totals and clear ---------------------------------------------------------
const isByModel = ref(true)

const { clear } = useGenAIApi()
const clearCalls = async () => {
  const where = activeProjectKey.value ? 'this project' : 'every project'
  const question = `Delete all LLM calls in ${where}? This cannot be undone. Their HTTP dumps and traces stay.`
  if (!window.confirm(question)) return
  try {
    await clear(activeProjectKey.value)
    if (callId.value) await openCall('')
    // The server sends no notice of it.
    await load()
  } catch (e) {
    showToast(`Could not delete the calls. ${e instanceof Error ? e.message : ''}`)
  }
}
</script>

<template>
  <LayoutBase heading="LLM calls">
    <template #sidebar>
      <LayoutSidebar />
    </template>

    <template #header>
      <LlmCallsHeader
        v-model:search="search"
        :filters="filters"
        :totals="totals"
        :with-help="state !== 'empty'"
        :with-search="!isPhone"
        @change="setFilters"
        @clear="clearCalls"
      />
    </template>

    <div
      class="llm-calls"
      :class="{ 'llm-calls--beside': isBeside }"
    >
      <div
        ref="body"
        class="llm-calls__main"
      >
        <SearchBar
          v-if="isPhone"
          v-model="search"
          class="llm-calls__search"
          placeholder="Search prompts, answers, errors"
          label="Search LLM calls"
        />

        <SkeletonLoader
          v-if="state === 'loading'"
          variant="card"
          aria-label="Loading LLM calls"
        />
        <StatusPanel
          v-else-if="state === 'error'"
          tone="error"
          title="Could not load the LLM calls"
          :text="error"
          action-label="Try again"
          @action="load"
        />
        <SetupGuide
          v-else-if="state === 'empty'"
          section-id="llm-calls"
          section-title="LLM calls"
          data-test="genai-empty"
        />
        <StatusPanel
          v-else-if="state === 'no-match'"
          title="No calls match"
          text="No call fits this period and these filters."
          action-label="Show all calls"
          @action="showEverything"
        />

        <template v-else>
          <TotalsStrip
            v-if="totals"
            :total="totals.total"
            :compact="isBeside"
          >
            <button
              v-if="!isBeside && !isPhone"
              type="button"
              class="llm-calls__by-model"
              :aria-expanded="isByModel"
              @click="isByModel = !isByModel"
            >
              By model
              <IconSvg
                name="collapsed"
                :class="{ 'llm-calls__up': isByModel }"
              />
            </button>
          </TotalsStrip>
          <ModelTable
            v-if="totals && isByModel && !isBeside && !isPhone"
            :models="totals.models"
            @pick="setFilters({ model: $event })"
          />

          <div
            class="llm-calls__pending"
            role="status"
          >
            <button
              v-if="pendingCount"
              type="button"
              data-test="genai-pending"
              @click="toNewCalls"
            >
              {{ pendingCount }} new {{ pendingCount === 1 ? 'call' : 'calls' }}
            </button>
          </div>
          <CallTable
            :calls="rows"
            :layout="layout"
            :selected-id="callId"
            :new-ids="newIds"
            :run-ids="runIds"
            @select="openCall($event.id)"
          />
          <p class="llm-calls__footer">
            {{ rows.length }} of {{ total }} {{ total === 1 ? 'call' : 'calls' }}
            <button
              v-if="hasMore"
              type="button"
              :disabled="isLoadingMore"
              @click="loadMore"
            >
              {{ isLoadingMore ? 'Loading…' : 'Show more' }}
            </button>
            <span
              v-if="error"
              role="alert"
            >{{ error }}</span>
          </p>
        </template>
      </div>

      <template v-if="callId">
        <div
          v-if="!isWide"
          class="llm-calls__scrim"
          @click="closeCall"
        />
        <CallPanel
          :key="String(isWide)"
          class="llm-calls__panel"
          :call="row"
          :detail="detail?.id === callId ? detail : null"
          :run="run"
          :state="callState"
          :error="callError"
          :tab="tab"
          :modal="!isWide"
          :has-previous="index > 0"
          :has-next="index >= 0 && index < rows.length - 1"
          @close="closeCall"
          @retry="reloadCall"
          @step="step"
          @open="openCall"
          @update:tab="setTab"
          @only-run="showOnlyRun"
        />
      </template>
    </div>
  </LayoutBase>
</template>

<style lang="scss" scoped>
@use 'src/entities/genai/ui/genai' as g;

.llm-calls {
  @include g.tokens;
}

.llm-calls__main {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  padding: 14px 20px 20px;

  @media (max-width: 767px) {
    padding: 10px 0 20px;

    > :not(.call-table) {
      margin-inline: 12px;
    }
  }
}

.llm-calls__search {
  flex: none;
  height: 38px;
}

.llm-calls--beside {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(480px, 600px);
  align-items: start;

  .llm-calls__panel {
    position: sticky;
    top: 0;
    height: calc(100vh - var(--hdr-row, 3rem) - var(--hdr-bar, 44px));
  }
}

.llm-calls__by-model {
  @include g.focus;

  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 28px;
  padding: 0 10px;
  border: 1px solid var(--g-line-2);
  border-radius: 4px;
  font-size: 12px;
  white-space: nowrap;

  &:hover {
    background: var(--g-hover);
  }

  :deep(svg) {
    width: 10px;
    height: 10px;
    fill: currentColor;
  }
}

.llm-calls__up {
  transform: rotate(180deg);
}

.llm-calls__pending {
  position: sticky;
  top: 8px;
  z-index: 1;
  display: flex;
  justify-content: center;
  height: 0;

  button {
    @include g.focus;

    height: 28px;
    padding: 0 12px;
    border-radius: 4px;
    background: #2563eb;
    color: #fff;
    font-size: 12px;
    font-weight: 600;
    box-shadow: 0 4px 12px rgb(0 0 0 / 20%);
  }
}

.llm-calls__footer {
  padding: 8px 0;
  color: var(--g-muted);
  font-size: 12px;
  text-align: center;

  button {
    @include g.focus;

    margin-left: 8px;
    color: var(--g-accent);
  }
}

.llm-calls__scrim {
  position: fixed;
  inset: 0;
  z-index: var(--z-overlay);
  background: rgb(3 7 18 / 50%);
}
</style>
