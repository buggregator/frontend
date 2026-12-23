<script lang="ts" setup>
import { useMediaQuery, useTitle } from '@vueuse/core'
import { storeToRefs } from 'pinia'
import { computed, ref, watch } from 'vue'
import {
  LayoutBase,
  LayoutSidebar,
  OBSERVABILITY_PHONE_QUERY,
  LogLineRow,
  ObservabilityTabs,
  SetupHelpButton,
  SetupGuide
} from '@/widgets/ui'
import { useVirtualFeed } from '@/shared/lib/use-virtual-feed'
import { PERIOD_OPTIONS, useEventsStore, useSettingsStore } from '@/shared/stores'
import { RouteName } from '@/shared/types'
import { AppHeader, HeaderCount, PeriodSelect, SkeletonLoader, StatusPanel } from '@/shared/ui'
import { BarHistogram } from '@/shared/ui/bar-histogram'
import { FilterBar, type BarFilter, type BarPatch } from '@/shared/ui/fields/filter-bar'
import {
  LOG_LEVELS,
  LOG_SERIES,
  LOG_SOURCES,
  SOURCE_LABELS,
  barsLabel,
  hasNarrowing,
  logKey,
  logLevelLabel,
  searchWords,
  toLogBars,
  useLogsData,
  useLogsQuery,
  useLogsStream,
  windowSeconds,
  type LogLevel,
  type LogLine,
  type LogSource,
  type LogsFilters
} from '../../lib'

// Every log as one searchable, filterable stream (#6701 variant A; #9258):
// Monolog records, Sentry logs and OpenTelemetry logs. Search and filters in
// the URL, counts per source and level, lines per minute, the lines
// themselves live.

useTitle('Logs | Buggregator')

const eventsStore = useEventsStore()
const { activeProjectKey } = storeToRefs(eventsStore)
// Menu variant C (#9246): the page is the Logs tab of «Observability».
const { navVariant } = storeToRefs(useSettingsStore())
const isObservability = computed(() => navVariant.value === 'c')
const isPhone = useMediaQuery(OBSERVABILITY_PHONE_QUERY)
const { filters, search, setFilters } = useLogsQuery()
const data = useLogsData(filters, activeProjectKey)
const {
  state,
  error,
  rows,
  facets,
  histogram,
  hasAnyLogs,
  hasMore,
  loadingMore,
  matchCount,
  totalCount
} = data

const stream = useLogsStream({
  onLines: data.addLines,
  fetchFresh: data.fetchFresh
})
// A new list is the newest anyway: what waited while paused is in it.
watch(state, (s) => s === 'loading' && stream.clearBuffer())
watch(filters, () => eventsStore.restartPause())

const words = computed(() => searchWords(filters.value.q))

// ---- filters ------------------------------------------------------------------
const period = computed({
  get: () => filters.value.window,
  set: (value: string) => setFilters({ window: value })
})

// Channel / service: Monolog's channels and the services of Sentry and OTel
// in one picker. The server takes one of either, so a new pick replaces the
// old one.
const facetOptions = (counts: Record<string, number> | undefined) =>
  Object.entries(counts ?? {})
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([value, count]) => ({ value, count }))
const originOptions = computed(() => {
  const seen = new Set<string>()
  return [...facetOptions(facets.value?.channel), ...facetOptions(facets.value?.service)].filter(
    (o) => !seen.has(o.value) && !!seen.add(o.value)
  )
})
const origin = computed(() => [filters.value.channel || filters.value.service].filter(Boolean))
const originPatch = (pick = ''): Partial<LogsFilters> => {
  if (!pick) return { channel: '', service: '' }
  const inChannels = !!facets.value?.channel?.[pick]
  const inServices = !!facets.value?.service?.[pick]
  // Not in the counts (a value kept from the URL): the kind picked before.
  const asChannel = inChannels || (!inServices && !filters.value.service)
  return asChannel ? { channel: pick, service: '' } : { channel: '', service: pick }
}

// No counts from an older server: no numbers.
const countOf = (counts: Record<string, number> | undefined, value: string) =>
  counts ? (counts[value] ?? 0) : null
const sourceTotal = computed(() => {
  const counts = facets.value?.source
  return counts ? LOG_SOURCES.reduce((n, s) => n + (counts[s] ?? 0), 0) : null
})
const barFilters = computed<BarFilter[]>(() => [
  {
    id: 'source',
    label: 'Source',
    kind: 'source',
    value: filters.value.sources,
    allCount: sourceTotal.value,
    options: LOG_SOURCES.map((s) => ({
      value: s,
      label: SOURCE_LABELS[s],
      count: countOf(facets.value?.source, s)
    })),
    testPrefix: 'logs-source-'
  },
  {
    id: 'level',
    label: 'Level',
    kind: 'choice',
    value: filters.value.levels,
    options: LOG_LEVELS.map((l) => ({
      value: l,
      label: logLevelLabel(l),
      count: countOf(facets.value?.level, l)
    })),
    testPrefix: 'logs-level-'
  },
  {
    id: 'origin',
    label: 'Channel / service',
    kind: 'multi',
    single: true,
    value: origin.value,
    options: originOptions.value
  },
  // The lines of one request, opened from its trace.
  ...(filters.value.trace
    ? [
        {
          id: 'trace',
          label: 'Trace',
          kind: 'multi' as const,
          single: true,
          value: [filters.value.trace],
          options: [{ value: filters.value.trace, label: `${filters.value.trace.slice(0, 8)}…` }]
        }
      ]
    : [])
])
const applyFilters = (patch: BarPatch) => {
  const { source, level, origin: from, trace } = patch.filters
  if (patch.search !== undefined) search.value = patch.search
  setFilters({
    ...(patch.search !== undefined && { q: patch.search.trim() }),
    ...(source && { sources: source.value as LogSource[] }),
    ...(level && { levels: level.value as LogLevel[] }),
    ...(from && originPatch(from.value[0])),
    ...(trace && { trace: trace.value[0] ?? '' })
  })
}
const narrowed = computed(() => hasNarrowing(filters.value))
const clearFilters = () => {
  search.value = ''
  setFilters({ q: '', sources: [], levels: [], channel: '', service: '', trace: '' })
}

// ---- what the page shows ------------------------------------------------------
const view = computed(() => {
  if (state.value === 'loading' && !rows.value.length) return 'loading'
  if (state.value === 'error') return 'error'
  if (!rows.value.length && state.value === 'ready') return hasAnyLogs.value ? 'no-match' : 'empty'
  return 'list'
})

const windowPhrase = computed(() => {
  if (!windowSeconds(filters.value.window)) return 'over all time'
  const option = PERIOD_OPTIONS.find((o) => o.value === filters.value.window)
  return `in the ${(option?.label ?? filters.value.window).toLowerCase()}`
})

const noMatchText = computed(() =>
  narrowed.value
    ? `Nothing ${windowPhrase.value} matches the search and filters. Widen the time or clear them.`
    : `No lines ${windowPhrase.value}. Pick a wider time to see older ones.`
)

// ---- the chart ----------------------------------------------------------------
const bars = computed(() => toLogBars(histogram.value, filters.value.window, data.countedAt.value))

// ---- rows ---------------------------------------------------------------------
const rowKey = (line: LogLine) => `log-${line.source}-${line.id}`
const keys = computed(() => rows.value.map(rowKey))
const { scroller, range, padTop, padBottom } = useVirtualFeed(keys, { estimate: 30, firstPage: 60 })
const rendered = computed(() => rows.value.slice(range.value.start, range.value.end))

const expanded = ref(new Set<string>())
const isExpanded = (line: LogLine) => expanded.value.has(logKey(line))
const setExpanded = (line: LogLine, open: boolean) => {
  const next = new Set(expanded.value)
  if (open) next.add(logKey(line))
  else next.delete(logKey(line))
  expanded.value = next
}
</script>

<template>
  <LayoutBase heading="Logs">
    <template #sidebar>
      <LayoutSidebar />
    </template>

    <template #header>
      <AppHeader keep-title>
        <RouterLink
          :to="{ name: RouteName.Home }"
          class="logs-page__crumb"
        >
          Home
        </RouterLink>
        <span
          class="logs-page__sep"
          aria-hidden="true"
        >/</span>
        <span class="logs-page__current">{{ isObservability ? 'Observability' : 'Logs' }}</span>

        <HeaderCount
          v-if="view === 'list' || view === 'no-match'"
          :shown="matchCount"
          :total="totalCount"
        />

        <template
          v-if="isObservability && !isPhone"
          #tabs
        >
          <ObservabilityTabs />
        </template>
        <template #controls>
          <SetupHelpButton
            v-if="view !== 'empty'"
            section-id="logs"
            section-title="Logs"
          />
        </template>
      </AppHeader>
    </template>

    <div class="logs-page">
      <ObservabilityTabs
        v-if="isObservability && isPhone"
        block
      />
      <FilterBar
        v-model:search="search"
        label="logs"
        placeholder="Search messages"
        :filters="barFilters"
        copy-link
        @apply="applyFilters"
      >
        <template #end>
          <PeriodSelect v-model="period" />
        </template>
      </FilterBar>

      <SkeletonLoader
        v-if="view === 'loading'"
        variant="card"
        :rows="6"
        aria-label="Loading logs"
      />

      <StatusPanel
        v-else-if="view === 'error'"
        tone="error"
        title="Could not load the logs"
        :text="error"
        action-label="Try again"
        @action="data.load()"
      />

      <SetupGuide
        v-else-if="view === 'empty'"
        section-id="logs"
        section-title="Logs"
        data-test="logs-empty"
      />

      <template v-else>
        <BarHistogram
          class="logs-page__chart"
          :bars="bars"
          :series="LOG_SERIES"
          :label="barsLabel(bars)"
          :end-label="windowSeconds(filters.window) ? 'now' : ''"
          bare
        />

        <StatusPanel
          v-if="view === 'no-match'"
          :title="narrowed ? 'No lines match' : 'No lines in this time'"
          :text="noMatchText"
          :action-label="narrowed ? 'Clear filters' : ''"
          data-test="logs-no-match"
          @action="clearFilters"
        />

        <div
          v-else
          ref="scroller"
          class="logs-page__list"
          role="list"
          :aria-label="`Log lines, ${rows.length} shown`"
          :aria-busy="state === 'loading'"
          data-test="logs-list"
        >
          <div :style="{ paddingTop: `${padTop}px`, paddingBottom: `${padBottom}px` }">
            <LogLineRow
              v-for="line in rendered"
              :id="rowKey(line)"
              :key="logKey(line)"
              role="listitem"
              data-virtual-item
              :line="line"
              :terms="words"
              :expanded="isExpanded(line)"
              @update:expanded="setExpanded(line, $event)"
            />
          </div>
          <div
            v-if="hasMore"
            class="logs-page__more"
          >
            <button
              type="button"
              class="logs-page__more-btn"
              :disabled="loadingMore"
              @click="data.loadMore()"
            >
              {{ loadingMore ? 'Loading…' : 'Load older lines' }}
            </button>
          </div>
        </div>
      </template>
    </div>
  </LayoutBase>
</template>

<style lang="scss" scoped>
.logs-page__crumb {
  @apply hidden sm:inline text-sm text-gray-500 dark:text-gray-400;
  @apply hover:text-gray-800 dark:hover:text-gray-200 transition-colors;
}

.logs-page__sep {
  @apply hidden sm:inline text-gray-300 dark:text-gray-700 mx-1.5 text-sm;
}

.logs-page__current {
  @apply text-sm font-medium text-gray-800 dark:text-gray-200;
}

.logs-page {
  @apply flex flex-col h-full min-h-0;
}

.logs-page__chart {
  @apply flex-none px-4 pt-2 pb-1 border-b border-gray-200 dark:border-gray-700;
}

.logs-page__list {
  @apply flex-1 min-h-0 overflow-y-auto;
  // useVirtualFeed keeps the first visible line in place itself.
  overflow-anchor: none;
}

.logs-page__more {
  @apply flex justify-center py-3;
}

.logs-page__more-btn {
  @apply h-7 px-3 rounded text-xs font-medium;
  @apply bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200;
  @apply hover:bg-gray-200 dark:hover:bg-gray-600 disabled:opacity-50 transition-colors;

  &:focus-visible {
    @apply outline-none ring-2 ring-blue-600 dark:ring-blue-400;
  }
}
</style>
