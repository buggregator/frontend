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
  useSetupValues
} from '@/widgets/ui'
import { useVirtualFeed } from '@/shared/lib/use-virtual-feed'
import { PERIOD_OPTIONS, useEventsStore, useSettingsStore } from '@/shared/stores'
import { RouteName } from '@/shared/types'
import {
  AppHeader,
  PauseButton,
  PeriodSelect,
  SearchBar,
  SegmentedControl,
  SkeletonLoader,
  StatusPanel,
  type SegmentedOption
} from '@/shared/ui'
import { BarHistogram } from '@/shared/ui/bar-histogram'
import { FacetPicker } from '@/shared/ui/facet-picker'
import {
  LOG_SERIES,
  LOG_SOURCES,
  SOURCE_LABELS,
  barsLabel,
  hasNarrowing,
  logKey,
  matchesLog,
  searchWords,
  toLogBars,
  useLogsData,
  useLogsQuery,
  useLogsStream,
  windowSeconds,
  type LogLevel,
  type LogLine,
  type LogSource
} from '../../lib'
import { LogsLevelChips } from '../logs-level-chips'

// Every log as one searchable, filterable stream (#6701 variant A; #9258):
// Monolog records, Sentry logs and OpenTelemetry logs. Search and filters in
// the URL, counts per source and level, lines per minute, the lines
// themselves live with a pause.

useTitle('Logs | Buggregator')

const { activeProjectKey } = storeToRefs(useEventsStore())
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
  matches: (line) => matchesLog(line, filters.value),
  onLines: data.addLines,
  fetchFresh: data.fetchFresh
})
const { paused, bufferedCount, bufferedMatchCount } = stream
// A new list is the newest anyway: what waited in the buffer is in it.
watch(state, (s) => s === 'loading' && stream.clearBuffer())

const words = computed(() => searchWords(filters.value.q))
const fmt = (n: number) => n.toLocaleString('en-US')

// ---- filters ------------------------------------------------------------------
type SourcePick = LogSource | ''
const sourceOptions = computed<SegmentedOption<SourcePick>[]>(() => {
  const counts = facets.value?.source
  const count = (s: LogSource) => (counts ? (counts[s] ?? 0) : null)
  const all = counts ? LOG_SOURCES.reduce((n, s) => n + (counts[s] ?? 0), 0) : null
  return [
    { value: '', label: 'All', count: all },
    ...LOG_SOURCES.map((s) => ({ value: s, label: SOURCE_LABELS[s], count: count(s) }))
  ]
})
// One source, or all of them (a URL may name two: none is pressed then).
const source = computed<SourcePick>({
  get: () => (filters.value.sources.length === 1 ? filters.value.sources[0] : ''),
  set: (value) => setFilters({ sources: value ? [value] : [] })
})
const levels = computed({
  get: () => filters.value.levels,
  set: (value: LogLevel[]) => setFilters({ levels: value })
})
const period = computed({
  get: () => filters.value.window,
  set: (value: string) => setFilters({ window: value })
})
const levelCounts = computed(() => facets.value?.level ?? null)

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
const origin = computed({
  get: () => [filters.value.channel || filters.value.service].filter(Boolean),
  set: (value: string[]) => {
    const pick = value.find((v) => !origin.value.includes(v)) ?? ''
    if (!pick) return setFilters({ channel: '', service: '' })
    const inChannels = !!facets.value?.channel?.[pick]
    const inServices = !!facets.value?.service?.[pick]
    // Not in the counts (a value kept from the URL): the kind picked before.
    const asChannel = inChannels || (!inServices && !filters.value.service)
    setFilters(asChannel ? { channel: pick, service: '' } : { channel: '', service: pick })
  }
})
const narrowed = computed(() => hasNarrowing(filters.value))
const clearFilters = () => {
  search.value = ''
  setFilters({ q: '', sources: [], levels: [], channel: '', service: '' })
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

const { values: setupValues, otlp } = useSetupValues()
const httpBase = computed(() => `http://${setupValues.value.host}:${setupValues.value.http_port}`)
const monologTarget = computed(() => `${setupValues.value.host}:${setupValues.value.monolog_port}`)
const otlpEndpoint = computed(() => `${httpBase.value}/v1/logs`)
const sentryDsn = computed(
  () =>
    `http://sentry@${setupValues.value.host}:${setupValues.value.http_port}/${setupValues.value.project}`
)

// ---- the chart ----------------------------------------------------------------
const bars = computed(() => toLogBars(histogram.value, filters.value.window, data.countedAt.value))

// ---- live ---------------------------------------------------------------------
const togglePause = () => stream.setPaused(!paused.value)
const pausedNote = computed(() => {
  const n = bufferedCount.value
  const m = bufferedMatchCount.value
  return `${fmt(n)} new line${n === 1 ? '' : 's'} while paused (${m ? `${fmt(m)} match` : 'none match'})`
})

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

        <template
          v-if="isObservability && !isPhone"
          #tabs
        >
          <ObservabilityTabs />
        </template>
        <template #controls>
          <SetupHelpButton
            section-id="monolog"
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
      <div
        class="logs-page__toolbar"
        role="search"
        aria-label="Filter logs"
      >
        <SearchBar
          v-model="search"
          class="logs-page__search"
          placeholder="Search messages…"
          label="Search logs"
        />
        <SegmentedControl
          v-model="source"
          :options="sourceOptions"
          label="Source"
          size="sm"
          test-prefix="logs-source-"
        />
        <LogsLevelChips
          v-model="levels"
          class="logs-page__levels"
          :counts="levelCounts"
        />
        <div class="logs-page__controls">
          <FacetPicker
            v-model="origin"
            label="Channel / service"
            :options="originOptions"
          />
          <PeriodSelect v-model="period" />
          <PauseButton
            class="logs-page__pause"
            :disabled-pause="false"
            :is-paused="paused"
            :total-new-events-count="bufferedCount"
            @toggle-update="togglePause"
          />
        </div>
      </div>

      <p
        v-if="filters.trace"
        class="logs-page__trace"
        data-test="logs-trace-filter"
      >
        <span>Lines of one request</span>
        <code class="logs-page__trace-id">{{ filters.trace }}</code>
        <button
          type="button"
          class="logs-page__link-btn"
          @click="setFilters({ trace: '' })"
        >
          Show all lines
        </button>
      </p>

      <SkeletonLoader
        v-if="view === 'loading'"
        variant="card"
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

      <StatusPanel
        v-else-if="view === 'empty'"
        title="No logs yet"
        text="Send logs from any of these; new lines show up here at once."
        data-test="logs-empty"
      >
        <ul class="logs-page__setup">
          <li data-test="logs-setup-monolog">
            <span class="logs-page__setup-name">Monolog</span>
            SocketHandler with the JSON formatter at
            <code>{{ monologTarget }}</code>
          </li>
          <li data-test="logs-setup-otel">
            <span class="logs-page__setup-name">OpenTelemetry</span>
            OTLP/HTTP logs exporter to
            <code>{{ otlpEndpoint }}</code>
            <template v-if="otlp.grpc">
              or OTLP/gRPC to
              <code>{{ otlp.grpc }}</code>
            </template>
          </li>
          <li data-test="logs-setup-sentry">
            <span class="logs-page__setup-name">Sentry</span>
            logs enabled in the SDK, DSN
            <code>{{ sentryDsn }}</code>
          </li>
        </ul>
        <div class="logs-page__setup-help">
          <SetupHelpButton
            section-id="monolog"
            section-title="Logs"
          />
          <SetupHelpButton
            section-id="sentry"
            section-title="Sentry and OpenTelemetry"
          />
        </div>
      </StatusPanel>

      <template v-else>
        <BarHistogram
          class="logs-page__chart"
          :bars="bars"
          :series="LOG_SERIES"
          :label="barsLabel(bars)"
          :end-label="windowSeconds(filters.window) ? 'now' : ''"
        >
          <span
            class="logs-page__summary"
            data-test="logs-summary"
          >
            <template v-if="narrowed">
              <strong>{{ fmt(matchCount) }}</strong> {{ matchCount === 1 ? 'match' : 'matches' }}
              <template v-if="filters.q">
                for <mark class="logs-page__q">{{ filters.q }}</mark>
              </template>
              {{ windowPhrase }}
              <span
                v-if="totalCount != null"
                class="logs-page__of"
              >· of {{ fmt(totalCount) }} lines</span>
            </template>
            <template v-else>
              <strong>{{ fmt(matchCount) }}</strong> {{ matchCount === 1 ? 'line' : 'lines' }}
              {{ windowPhrase }}
            </template>
          </span>
        </BarHistogram>

        <p
          class="logs-page__paused"
          :class="{ 'logs-page__paused--on': paused && bufferedCount > 0 }"
          aria-live="polite"
          data-test="logs-paused"
        >
          <template v-if="paused && bufferedCount > 0">
            {{ pausedNote }} ·
            <button
              type="button"
              class="logs-page__link-btn"
              @click="stream.showBuffered()"
            >
              Show them
            </button>
          </template>
        </p>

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
  @apply flex flex-col h-full min-h-0 gap-2 px-3 pt-3 md:px-4;
}

.logs-page__toolbar {
  @apply flex flex-wrap items-center gap-2 min-w-0;
}

.logs-page__search {
  flex: 1 1 14rem;
  @apply max-w-md;
}

.logs-page__levels {
  @apply max-w-full;
}

.logs-page__controls {
  @apply flex flex-wrap items-center gap-2;
}

.logs-page__pause {
  @apply ml-auto;
}

@media (max-width: 639px) {
  .logs-page__search {
    @apply max-w-none basis-full;
  }

  .logs-page__controls {
    @apply w-full;
  }
}

.logs-page__setup {
  @apply flex flex-col gap-1.5 my-3 text-xs text-left text-gray-600 dark:text-gray-300;

  code {
    @apply font-mono px-1 rounded-sm bg-gray-100 dark:bg-gray-700 break-all;
  }
}

.logs-page__setup-name {
  @apply inline-block w-24 font-semibold text-gray-800 dark:text-gray-100;
}

.logs-page__setup-help {
  @apply flex flex-wrap justify-center gap-2;
}

.logs-page__trace {
  @apply flex flex-wrap items-center gap-2 text-xs text-gray-600 dark:text-gray-300;
}

.logs-page__trace-id {
  @apply font-mono px-1.5 py-0.5 rounded bg-gray-100 dark:bg-gray-700 break-all;
}

.logs-page__link-btn {
  @apply text-blue-700 dark:text-blue-300 underline underline-offset-2 rounded-sm;
  @apply hover:text-blue-900 dark:hover:text-blue-200;

  &:focus-visible {
    @apply outline-none ring-2 ring-blue-600 dark:ring-blue-400;
  }
}

.logs-page__summary {
  @apply text-gray-600 dark:text-gray-300;

  strong {
    @apply font-semibold text-gray-900 dark:text-gray-100;
  }
}

.logs-page__q {
  @apply font-mono px-1 rounded-sm bg-yellow-200 dark:bg-yellow-500/30 text-inherit;
}

.logs-page__of {
  @apply text-gray-500 dark:text-gray-400;
}

.logs-page__paused {
  @apply hidden;
}

.logs-page__paused--on {
  @apply block py-1.5 text-center text-xs rounded;
  @apply bg-amber-50 dark:bg-amber-500/10 text-amber-800 dark:text-amber-300;
}

.logs-page__list {
  @apply flex-1 min-h-0 overflow-y-auto -mx-3 md:-mx-4;
  @apply border-t border-gray-200 dark:border-gray-700;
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
