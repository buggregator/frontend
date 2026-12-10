<script lang="ts" setup>
import { useMediaQuery, useTitle } from '@vueuse/core'
import { storeToRefs } from 'pinia'
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import {
  LayoutBase,
  LayoutSidebar,
  OBSERVABILITY_PHONE_QUERY,
  ObservabilityTabs,
  SetupGuide
} from '@/widgets/ui'
import { onSentryEvent, TraceTable, useSentryTraces } from '@/entities/sentry'
import { useEventsStore, useSettingsStore } from '@/shared/stores'
import { RouteName } from '@/shared/types'
import {
  AppHeader,
  FilterChip,
  PauseButton,
  PeriodSelect,
  SearchBar,
  SegmentedControl,
  SkeletonLoader,
  StatusPanel,
  type SegmentedOption
} from '@/shared/ui'
import {
  SLOWER_OPTIONS,
  slowerLabel,
  useTracesQuery,
  type TracesSort,
  type TracesSource
} from '../../lib'
import { TracePreviewPane } from '../trace-preview-pane'

// Traces from every source in one list (#9245, design #9236 A): Sentry SDK
// and OpenTelemetry, filtered by source, route, duration and service, the
// filters in the URL, new traces live with a pause.

useTitle('Traces | Buggregator')

// Menu variant C (#9246): the page is the Traces tab of «Observability».
const { navVariant } = storeToRefs(useSettingsStore())
const isObservability = computed(() => navVariant.value === 'c')
const isPhone = useMediaQuery(OBSERVABILITY_PHONE_QUERY)

const { filters, search, setFilters } = useTracesQuery()
const {
  traces,
  hasLoaded,
  error,
  isInitialLoading,
  total,
  filters: request,
  fetchList
} = useSentryTraces()

const applyFilters = () => {
  request.source = filters.value.source || null
  request.name = filters.value.q || null
  request.minDuration = filters.value.slower || null
  request.service = filters.value.service || null
  request.hasErrors = filters.value.errors
  request.sort = filters.value.sort
}
applyFilters()

// A filter change is a user action: show the loading state.
const reload = () => {
  hasLoaded.value = false
  newCount.value = 0
  fetchList()
}
watch(filters, () => {
  applyFilters()
  reload()
})
// The project and the period are mixed into the request, not reactive on their own.
const { activeProjectKey, period } = storeToRefs(useEventsStore())
watch([activeProjectKey, period], reload)

// ---- live, with a pause -------------------------------------------------------
const paused = ref(false)
const newCount = ref(0)
onSentryEvent(() => {
  if (paused.value) newCount.value++
  else fetchList()
}, ['trace'])
const togglePause = () => {
  paused.value = !paused.value
  if (!paused.value && newCount.value) {
    newCount.value = 0
    fetchList()
  }
}

onMounted(fetchList)

// ---- filters ------------------------------------------------------------------
const sourceOptions: SegmentedOption<TracesSource>[] = [
  { value: '', label: 'All' },
  { value: 'sentry', label: 'Sentry' },
  { value: 'otel', label: 'OTel' }
]
const source = computed({
  get: () => filters.value.source,
  set: (value: TracesSource) => setFilters({ source: value })
})
const slower = computed({
  get: () => String(filters.value.slower),
  set: (value: string) => setFilters({ slower: Number(value) })
})
const sort = computed({
  get: () => filters.value.sort,
  set: (value: TracesSort) => setFilters({ sort: value })
})
const toggleErrors = () => setFilters({ errors: !filters.value.errors })
const narrowed = computed(
  () =>
    !!(
      filters.value.source ||
      filters.value.q ||
      filters.value.slower ||
      filters.value.service ||
      filters.value.errors
    )
)
// The order stays: it hides nothing.
const clearFilters = () => {
  search.value = ''
  setFilters({ source: '', q: '', slower: 0, service: '', errors: false })
}

// ---- the trace panel (variant C) ----------------------------------------------
// From 1280 px the selected trace shows beside the list; narrower, a row opens
// the trace page as everywhere else.
const isWide = useMediaQuery('(min-width: 1280px)')
const hasPane = computed(() => isObservability.value && isWide.value)
const selectedId = ref<string | null>(null)
const body = ref<HTMLElement | undefined>()
const selected = computed(() =>
  hasPane.value ? (traces.value.find((t) => t.trace_id === selectedId.value) ?? null) : null
)
const closePane = async () => {
  const id = selectedId.value
  selectedId.value = null
  await nextTick()
  // Back to the row the panel was opened from.
  Array.from(body.value?.querySelectorAll<HTMLElement>('[data-trace-id]') ?? [])
    .find((el) => el.dataset.traceId === id)
    ?.focus()
}

// ---- what the page shows ------------------------------------------------------
const view = computed(() => {
  if (isInitialLoading.value) return 'loading'
  if (error.value) return 'error'
  if (!traces.value.length) return narrowed.value ? 'no-match' : 'empty'
  return 'list'
})
</script>

<template>
  <LayoutBase heading="Traces">
    <template #sidebar>
      <LayoutSidebar />
    </template>

    <template #header>
      <AppHeader keep-title>
        <RouterLink
          :to="{ name: RouteName.Home }"
          class="traces-page__crumb"
        >
          Home
        </RouterLink>
        <span
          class="traces-page__sep"
          aria-hidden="true"
        >/</span>
        <template v-if="isObservability">
          <span class="traces-page__current">Observability</span>
        </template>
        <template v-else>
          <span class="traces-page__crumb">Observe</span>
          <span
            class="traces-page__sep"
            aria-hidden="true"
          >/</span>
          <span class="traces-page__current">Traces</span>
        </template>
        <template
          v-if="isObservability && !isPhone"
          #tabs
        >
          <ObservabilityTabs />
        </template>
      </AppHeader>
    </template>

    <div class="traces-page">
      <ObservabilityTabs
        v-if="isObservability && isPhone"
        block
      />
      <div
        class="traces-page__toolbar"
        role="search"
        aria-label="Filter traces"
      >
        <SegmentedControl
          v-model="source"
          :options="sourceOptions"
          label="Source"
          size="sm"
          test-prefix="traces-source-"
        />
        <SearchBar
          v-model="search"
          class="traces-page__search"
          placeholder="Search route or transaction…"
          label="Search traces"
        />
        <div class="traces-page__controls">
          <label class="traces-page__slower">
            <span class="traces-page__slower-label">Slower than</span>
            <select
              v-model="slower"
              class="traces-page__select"
              data-test="traces-slower"
            >
              <option value="0">Any</option>
              <option
                v-for="ms in SLOWER_OPTIONS"
                :key="ms"
                :value="String(ms)"
              >
                {{ slowerLabel(ms) }}
              </option>
            </select>
          </label>
          <button
            type="button"
            class="traces-page__toggle"
            :class="{ 'traces-page__toggle--on': filters.errors }"
            :aria-pressed="filters.errors"
            data-test="traces-errors"
            @click="toggleErrors"
          >
            With errors
          </button>
          <label class="traces-page__slower">
            <span class="traces-page__slower-label">Sort</span>
            <select
              v-model="sort"
              class="traces-page__select"
              data-test="traces-sort"
            >
              <option value="recent">Newest first</option>
              <option value="duration">Slowest first</option>
            </select>
          </label>
          <PeriodSelect />
          <PauseButton
            :disabled-pause="false"
            :is-paused="paused"
            :total-new-events-count="newCount"
            @toggle-update="togglePause"
          />
        </div>
      </div>

      <div
        v-if="filters.slower || filters.service"
        class="traces-page__chips"
      >
        <FilterChip
          v-if="filters.slower"
          name="Duration"
          op="gt"
          :value="slowerLabel(filters.slower)"
          data-test="traces-slower-chip"
          @remove="setFilters({ slower: 0 })"
        />
        <FilterChip
          v-if="filters.service"
          name="Service"
          :value="filters.service"
          :remove-label="`Show traces of all services, not only ${filters.service}`"
          data-test="traces-service-chip"
          @remove="setFilters({ service: '' })"
        />
      </div>

      <SkeletonLoader
        v-if="view === 'loading'"
        variant="card"
        aria-label="Loading traces"
      />

      <StatusPanel
        v-else-if="view === 'error'"
        tone="error"
        title="Could not load traces"
        :text="error"
        action-label="Try again"
        @action="fetchList"
      />

      <StatusPanel
        v-else-if="view === 'no-match'"
        title="No traces match"
        text="Nothing in this period matches the filters. Widen the period or clear them."
        action-label="Clear filters"
        data-test="traces-no-match"
        @action="clearFilters"
      />

      <SetupGuide
        v-else-if="view === 'empty'"
        section-id="sentry"
        section-title="Sentry"
        kicker="Traces"
        data-test="traces-empty"
      />

      <div
        v-else
        ref="body"
        class="traces-page__body"
        :class="{ 'traces-page__body--pane': selected }"
      >
        <div class="traces-page__list">
          <TraceTable
            :traces="traces"
            :selectable="hasPane"
            :selected-id="selected?.trace_id ?? null"
            :compact="!!selected"
            @select="selectedId = $event.trace_id"
          />
          <p
            class="traces-page__footer"
            data-test="traces-total"
          >
            {{ total }} trace{{ total !== 1 ? 's' : '' }}
          </p>
        </div>
        <TracePreviewPane
          v-if="selected"
          :key="selected.trace_id"
          class="traces-page__pane"
          :trace="selected"
          @close="closePane"
        />
      </div>
    </div>
  </LayoutBase>
</template>

<style lang="scss" scoped>
.traces-page {
  @apply flex flex-col gap-3 p-4;
}

.traces-page__crumb {
  @apply text-gray-500 dark:text-gray-400;
}
a.traces-page__crumb:hover {
  @apply text-gray-900 dark:text-gray-100;
}
.traces-page__sep {
  @apply mx-1.5 text-gray-400 dark:text-gray-500;
}
.traces-page__current {
  @apply font-semibold text-gray-900 dark:text-gray-100;
}

.traces-page__toolbar {
  @apply flex flex-wrap items-center gap-2;
}
.traces-page__search {
  @apply flex-1 min-w-[12rem];
}
.traces-page__controls {
  @apply flex flex-wrap items-center gap-2;
}

.traces-page__slower {
  @apply inline-flex items-center gap-1.5 text-xs text-gray-600 dark:text-gray-300;
}
.traces-page__slower-label {
  @apply whitespace-nowrap;
}
.traces-page__select {
  @apply h-8 px-2 rounded-[3px] text-xs;
  @apply bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600;
  @apply text-gray-900 dark:text-gray-100;
  @apply focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500;
}

.traces-page__toggle {
  @apply h-8 px-2.5 rounded-[3px] text-xs font-medium whitespace-nowrap;
  @apply bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600;
  @apply text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700;
  @apply focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500;
}
.traces-page__toggle--on {
  @apply border-red-500 text-red-700 bg-red-50 dark:border-red-400 dark:text-red-300 dark:bg-red-950/40;
}

.traces-page__chips {
  @apply flex flex-wrap gap-2;
}

.traces-page__body--pane {
  @apply grid gap-0 items-start;
  grid-template-columns: minmax(0, 1fr) 24rem;
}
.traces-page__list {
  @apply min-w-0;
}
.traces-page__pane {
  @apply sticky top-0 max-h-[calc(100vh-7rem)];
}

.traces-page__footer {
  @apply text-center py-2 text-xs text-gray-500 dark:text-gray-400;
}
</style>
