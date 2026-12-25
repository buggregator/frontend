<script lang="ts" setup>
import { useMediaQuery, useTitle } from '@vueuse/core'
import { storeToRefs } from 'pinia'
import { computed, ref, shallowRef, watch } from 'vue'
import {
  PageFrame,
  OBSERVABILITY_PHONE_QUERY,
  LogLineDetails,
  LogLineRow,
  ObservabilityTabs,
  SetupHelpButton,
  SetupGuide
} from '@/widgets/ui'
import { formatDate } from '@/shared/lib/formats'
import { withDays } from '@/shared/lib/formats/day-label'
import { useToday } from '@/shared/lib/formats/use-today'
import { useNavVariant, usePageSide } from '@/shared/lib/shell'
import { useListWalk } from '@/shared/lib/use-keyboard-nav'
import { useRowKeys } from '@/shared/lib/use-row-keys'
import { useVirtualFeed } from '@/shared/lib/use-virtual-feed'
import { PERIOD_OPTIONS, useEventsStore } from '@/shared/stores'
import { AppButton, PageSide, PeriodSelect, SkeletonLoader, StatusPanel } from '@/shared/ui'
import { BarHistogram } from '@/shared/ui/bar-histogram'
import { DayLine } from '@/shared/ui/day-line'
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
const navVariant = useNavVariant()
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
const count = computed(() =>
  view.value === 'list' || view.value === 'no-match'
    ? { shown: matchCount.value, total: totalCount.value }
    : null
)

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
// A line shows only the clock.
const today = useToday()
const lines = computed(() => withDays(rows.value, rowKey, ({ timestamp }) => new Date(timestamp), today()))
const { scroller, range, padTop, padBottom, scrollToKey } = useVirtualFeed(
  computed(() => lines.value.map(({ key }) => key)),
  { estimate: 30, firstPage: 60 }
)
const rendered = computed(() => lines.value.slice(range.value.start, range.value.end))

const expanded = ref(new Set<string>())
// In a shell with a place beside the page (Desk) one line is open there, the
// newest until another is picked; the keys go from line to line.
const { isOn: isBeside } = usePageSide('detail')
const picked = shallowRef<LogLine>()
const opened = computed(() => (isBeside.value ? (picked.value ?? rows.value[0]) : undefined))
// Another question or project is another list.
watch([filters, activeProjectKey], () => (picked.value = undefined))
// Picked since the window was narrow last: later it is folded only by hand.
let isPickNew = false
const pick = (line?: LogLine) => {
  picked.value = line
  isPickNew = true
}
// The window gets narrow: the line that was picked stays open, in its place.
watch(isBeside, (is) => {
  if (is) return
  if (picked.value && isPickNew) setExpanded(picked.value, true)
  isPickNew = false
})
// Without that place the keys take the focus from row to row.
useRowKeys(computed(() => (isBeside.value ? null : scroller.value)), '.expandable-row__toggle')
useListWalk(keys, {
  isOn: isBeside,
  openId: computed(() => opened.value && rowKey(opened.value)),
  open: (key) => pick(rows.value.find((row) => rowKey(row) === key)),
  // The focus goes along: Enter on the row left behind would open that one again.
  scrollToId: async (key) => {
    await scrollToKey(key, 'auto')
    document.getElementById(key)?.querySelector<HTMLElement>('.expandable-row__toggle')?.focus({ preventScroll: true })
  }
})
const isExpanded = (line: LogLine) =>
  opened.value ? logKey(line) === logKey(opened.value) : expanded.value.has(logKey(line))
const setExpanded = (line: LogLine, open: boolean) => {
  if (isBeside.value) return pick(line)
  const next = new Set(expanded.value)
  if (open) next.add(logKey(line))
  else next.delete(logKey(line))
  expanded.value = next
}
</script>

<template>
  <PageFrame title="Logs" :count="count">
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
            <template
              v-for="{ key, item: line, day } in rendered"
              :key="key"
            >
              <LogLineRow
                v-if="line"
                :id="key"
                role="listitem"
                data-virtual-item
                :line="line"
                :terms="words"
                :expanded="isExpanded(line)"
                :is-beside="isBeside"
                @update:expanded="setExpanded(line, $event)"
              />
              <!-- A list holds its items only. -->
              <DayLine
                v-else
                :id="key"
                class="logs-page__day"
                :day="day"
                role="presentation"
                data-virtual-item
              />
            </template>
          </div>
          <div
            v-if="hasMore"
            class="logs-page__more"
          >
            <AppButton
              :disabled="loadingMore"
              @click="data.loadMore()"
            >
              {{ loadingMore ? 'Loading…' : 'Load older lines' }}
            </AppButton>
          </div>
        </div>
        <PageSide
          v-if="isBeside && opened && view === 'list'"
          name="detail"
        >
          <section
            class="logs-page__opened"
            aria-label="The opened line"
            data-test="logs-opened"
          >
            <p class="logs-page__opened-head">
              <b :data-level="opened.level">{{ logLevelLabel(opened.level) }}</b>
              {{ opened.channel || opened.service_name }}
              <time :datetime="opened.timestamp">{{ formatDate(opened.timestamp, 'DD.MM.YYYY HH:mm:ss.SSS') }}</time>
            </p>
            <LogLineDetails
              :key="logKey(opened)"
              :line="opened"
            />
          </section>
        </PageSide>
      </template>
    </div>
  </PageFrame>
</template>

<style lang="scss" scoped>
.logs-page {
  @apply flex flex-col h-full min-h-0;

  // It takes what the filters leave, not the height of the whole page.
  > .status-panel {
    min-height: 0;
  }
}

.logs-page__chart {
  @apply flex-none px-4 pt-2 pb-1 border-b border-gray-200 dark:border-gray-700;
}

.logs-page__list {
  @apply flex-1 min-h-0 overflow-y-auto;
  // useVirtualFeed keeps the first visible line in place itself.
  overflow-anchor: none;
}

.logs-page__day {
  padding-inline: 14px;
}

.logs-page__opened {
  padding: 14px 16px 24px;
}

.logs-page__opened-head {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 10px;
  margin-bottom: 12px;
  color: var(--text-2);
  overflow-wrap: anywhere;
}

.logs-page__more {
  @apply flex justify-center py-3;
}

</style>
