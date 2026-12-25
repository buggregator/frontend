<script lang="ts" setup>
import { useLocalStorage, useMediaQuery } from '@vueuse/core'
import { storeToRefs } from 'pinia'
import { computed, nextTick, onMounted, ref, shallowRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  PageFrame,
  OBSERVABILITY_PHONE_QUERY,
  ObservabilityTabs,
  SetupGuide,
  SetupHelpButton
} from '@/widgets/ui'
import { onSentryEvent, ServiceMap, traceRows, TraceTable, useSentryTraces } from '@/entities/sentry'
import type { SentryTrace } from '@/entities/sentry/types'
import { useNavVariant, usePane, usePaneTitle, useRowList, useShell } from '@/shared/lib/shell'
import { useEventsStore } from '@/shared/stores'
import { LocalStorageKeys } from '@/shared/types'
import {
  AppButton,
  PeriodSelect,
  RowList,
  SegmentedControl,
  type SegmentedOption,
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
// filters in the URL, new traces live. ?view=map: the services of the period
// and the calls between them; the filters of the list do not reach it.

usePaneTitle('Traces | Buggregator')

// Menu variant C (#9246): the page is the Traces tab of «Observability».
const navVariant = useNavVariant()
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

// The map has its own request: the list behind it is not read.
const route = useRoute()
const isMap = computed(() => route.query.view === 'map')
const refresh = () => {
  if (!isMap.value) fetchList()
}
// A filter change is a user action: show the loading state, another list has
// another trace beside it.
const reload = () => {
  hasLoaded.value = false
  shown.value = null
  refresh()
}
watch([filters, isMap], () => {
  eventsStore.restartPause()
  applyFilters()
  reload()
})
// The project and the period are mixed into the request, not reactive on their own.
const eventsStore = useEventsStore()
const { activeProjectKey, period } = storeToRefs(eventsStore)
watch([activeProjectKey, period], reload)

onSentryEvent(refresh, ['trace'])

onMounted(refresh)

// ---- list or map ---------------------------------------------------------------
const router = useRouter()
const VIEWS: SegmentedOption<string>[] = [
  { value: 'list', label: 'List', icon: 'view-list' },
  { value: 'map', label: 'Map', icon: 'view-map' }
]
const pageView = computed({
  get: () => (isMap.value ? 'map' : 'list'),
  set: (value) => {
    const { view: _view, ...rest } = route.query
    router.push({ query: value === 'map' ? { ...rest, view: 'map' } : rest })
  }
})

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
    options: [{ value: 'errors', label: 'Failed' }],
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

// ---- a preview beside the list --------------------------------------------------
// From 1280 px. Always there in menu variant C of today's look, a choice of
// the person elsewhere; without it a row opens the trace page.
// In a pane the trace opens in the other one, and the shell has the two views.
const isInPane = !!usePane()
const shell = useShell()
const hasRoom = useMediaQuery('(min-width: 1280px)')
const isWide = computed(() => hasRoom.value && !isInPane)
const previewOn = useLocalStorage(LocalStorageKeys.TracesPreview, false)
const hasPane = computed(() => isWide.value && (isObservability.value || previewOn.value))
// The trace in it stays while it is read: new traces come above it, a busy
// list may push it out.
const shown = shallowRef<SentryTrace | null>(null)
const body = ref<HTMLElement | undefined>()
const selected = computed(() => (hasPane.value ? shown.value : null))
watch(
  [traces, hasPane],
  () => {
    const id = shown.value?.trace_id
    const fresh = traces.value.find((t) => t.trace_id === id)
    if (fresh || !traces.value.length) shown.value = fresh ?? null
    else if (!id && hasPane.value && !isObservability.value) shown.value = traces.value[0]
  },
  { immediate: true }
)
const closePane = async () => {
  const id = selected.value?.trace_id
  shown.value = null
  if (!isObservability.value) previewOn.value = false
  await nextTick()
  // Back to the row the panel was opened from.
  Array.from(body.value?.querySelectorAll<HTMLElement>('[data-trace-id]') ?? [])
    .find((el) => el.dataset.traceId === id)
    ?.focus()
}

const rows = computed(() => traceRows(traces.value))
const asRows = useRowList(() => rows.value, () => isInitialLoading.value)

// ---- what the page shows ------------------------------------------------------
const view = computed(() => {
  if (isInitialLoading.value) return 'loading'
  if (error.value) return 'error'
  if (!traces.value.length) return narrowed.value ? 'no-match' : 'empty'
  return 'list'
})
const count = computed(() =>
  !isMap.value && (view.value === 'list' || view.value === 'no-match') ? { shown: total.value } : null
)
</script>

<template>
  <PageFrame title="Traces" :count="count">
    <template
      v-if="isObservability && !isPhone"
      #tabs
    >
      <ObservabilityTabs />
    </template>

    <template #controls>
      <SegmentedControl
        v-if="!isInPane && !shell?.hasViewTabs"
        v-model="pageView"
        :options="VIEWS"
        label="Traces view"
        size="sm"
        icon-only-on-phone
        test-prefix="traces-view-"
      />
      <AppButton
        v-if="isWide && !isObservability && !isMap"
        class="traces-page__preview-button"
        icon="sidebar-left"
        icon-only
        label="Show a trace beside the list"
        :pressed="previewOn"
        data-test="traces-preview"
        @click="previewOn = !previewOn"
      />
      <SetupHelpButton
        section-id="traces"
        section-title="Tracing"
      />
    </template>

    <div class="traces-page">
      <ObservabilityTabs
        v-if="isObservability && isPhone"
        block
      />
      <FilterBar
        :search="isMap ? undefined : search"
        label="traces"
        placeholder="Search route or transaction"
        :filters="isMap ? [] : barFilters"
        copy-link
        @update:search="search = $event"
        @apply="applyPatch"
      >
        <template
          v-if="!isMap"
          #view
        >
          <SelectField
            v-model="sort"
            label="Sort"
            :options="SORT_OPTIONS"
            data-test="traces-sort"
          />
        </template>
        <template #end>
          <PeriodSelect />
        </template>
      </FilterBar>

      <ServiceMap v-if="isMap" />

      <SkeletonLoader
        v-else-if="view === 'loading'"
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
        section-id="traces"
        section-title="Tracing"
        data-test="traces-empty"
      />

      <RowList
        v-else-if="asRows"
        label="Traces"
        :rows="rows"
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
            @select="shown = $event"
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
  </PageFrame>
</template>

<style lang="scss" scoped>
.traces-page {
  @apply flex flex-col;
}

// The icon of the menu, for the other side.
.traces-page__preview-button :deep(svg) {
  transform: scaleX(-1);
}

.traces-page__list {
  min-width: 0;
  max-width: 1432px;
  padding: 12px 16px;
}

.traces-page__body--pane {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 420px;
  align-items: start;
}

.traces-page__pane {
  position: sticky;
  top: 0;
  height: calc(100vh - 96px);
}

@media (max-width: 700px) {
  .traces-page__list {
    padding: 10px;
  }
}
</style>
