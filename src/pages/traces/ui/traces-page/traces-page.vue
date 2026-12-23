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
  PauseButton,
  PeriodSelect,
  SelectField,
  SkeletonLoader,
  StatusPanel
} from '@/shared/ui'
import { FilterBar, type BarFilter, type BarPatch } from '@/shared/ui/fields/filter-bar'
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
const sort = computed({
  get: () => filters.value.sort,
  set: (value: string) => setFilters({ sort: value as TracesSort })
})
const SORT_OPTIONS = [
  { value: 'recent', label: 'Newest first' },
  { value: 'duration', label: 'Slowest first' }
]
// The API does not list the services: the ones on screen, or a typed name.
const services = computed(() => [...new Set(traces.value.flatMap((t) => t.services ?? []))].sort())
const slowerOptions = computed(() => {
  const own = filters.value.slower
  const all = [...new Set([...SLOWER_OPTIONS, ...(own ? [own] : [])])].sort((a, b) => a - b)
  return all.map((ms) => ({ value: String(ms), label: slowerLabel(ms) }))
})
const barFilters = computed<BarFilter[]>(() => [
  {
    id: 'source',
    label: 'Source',
    kind: 'source',
    value: filters.value.source ? [filters.value.source] : [],
    options: [
      { value: 'sentry', label: 'Sentry' },
      { value: 'otel', label: 'OTel' }
    ],
    testPrefix: 'traces-source-'
  },
  {
    id: 'errors',
    label: 'Status',
    kind: 'choice',
    value: filters.value.errors ? ['errors'] : [],
    options: [{ value: 'errors', label: 'With errors' }],
    testPrefix: 'traces-'
  },
  {
    id: 'slower',
    label: 'Slower than',
    kind: 'select',
    value: filters.value.slower ? [String(filters.value.slower)] : [],
    options: slowerOptions.value
  },
  {
    id: 'service',
    label: 'Service',
    kind: 'multi',
    single: true,
    canType: true,
    value: filters.value.service ? [filters.value.service] : [],
    options: services.value.map((value) => ({ value }))
  }
])
const applyPatch = (patch: BarPatch) => {
  const { source, errors, slower, service } = patch.filters
  if (patch.search !== undefined) search.value = patch.search
  setFilters({
    ...(patch.search !== undefined && { q: patch.search.trim() }),
    ...(source && { source: (source.value[0] ?? '') as TracesSource }),
    ...(errors && { errors: errors.value.length > 0 }),
    ...(slower && { slower: Number(slower.value[0] ?? 0) }),
    ...(service && { service: service.value[0] ?? '' })
  })
}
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
      <FilterBar
        v-model:search="search"
        label="traces"
        placeholder="Search route or transaction"
        :filters="barFilters"
        copy-link
        @apply="applyPatch"
      >
        <template #end>
          <PeriodSelect />
          <PauseButton
            :disabled-pause="false"
            :is-paused="paused"
            :total-new-events-count="newCount"
            @toggle-update="togglePause"
          />
        </template>
      </FilterBar>

      <div class="traces-page__count">
        <span
          v-if="view === 'list'"
          data-test="traces-total"
        >
          <b>{{ total }}</b> trace{{ total !== 1 ? 's' : ''
          }}{{ narrowed ? (total !== 1 ? ' match' : ' matches') : '' }}
        </span>
        <SelectField
          v-model="sort"
          class="traces-page__sort"
          label="Sort"
          :options="SORT_OPTIONS"
          data-test="traces-sort"
        />
      </div>

      <SkeletonLoader
        v-if="view === 'loading'"
        variant="card"
        :rows="6"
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
        class="traces-page__guide"
        section-id="traces"
        section-title="Tracing"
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

.traces-page__count {
  @apply flex items-center gap-3 text-xs text-gray-600 dark:text-gray-300;

  b {
    @apply font-semibold text-gray-900 dark:text-gray-100;
  }
}
.traces-page__sort {
  @apply ml-auto;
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

/* On a phone the guide has its own side padding: the page's comes off. */
@media (max-width: 639px) {
  .traces-page .traces-page__guide {
    width: calc(100% + 2 * 1rem);
    margin-inline: -1rem;
  }
}
</style>
