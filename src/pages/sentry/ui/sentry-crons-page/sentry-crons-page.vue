<script lang="ts" setup>
import { computed, ref, watch } from 'vue'
import { SetupGuide } from '@/widgets/ui'
import {
  allCronsRow,
  cronRows,
  SentryCronTable,
  monitorStatus,
  needsAttention,
  summarizeMonitors,
  useCronClock,
  useCronMonitors,
  useSentryShown
} from '@/entities/sentry'
import type { CronMonitor } from '@/entities/sentry/types'
import { usePane, usePaneTitle, useRowList } from '@/shared/lib/shell'
import { RowList, SkeletonLoader, StatusPanel } from '@/shared/ui'
import { FilterBar, type BarFilter, type BarPatch } from '@/shared/ui/fields/filter-bar'
import { useQueryFilters } from '@/shared/ui/fields/filter-bar/use-query-filters'

usePaneTitle('Sentry Crons | Buggregator')

// The Crons tab (#6617, design #6600 A). Live through `sentry.stored` kind
// `cron`, and on coming back to the browser tab.
const { monitors, isInitialLoading, error, unsupported, fetchMonitors } = useCronMonitors()
const now = useCronClock()
// Beside the list (Desk): the table of all jobs, whatever the list is narrowed to.
const isDetail = usePane()?.name === 'detail'

const summary = computed(() => summarizeMonitors(monitors.value, now.value))

// In the URL: ?q=backup&show=attention.
const { values, setValues } = useQueryFilters(['q', 'show'])
const query = ref(values.value.q[0] ?? '')
watch(query, (q) => setValues({ q: [q.trim()].filter(Boolean) }))
const show = computed(() => values.value.show.filter((s) => s === 'attention' || s === 'running'))
const isPicked = (m: CronMonitor) => {
  const status = monitorStatus(m, now.value)
  return show.value.some((s) => (s === 'running' ? status === s : needsAttention(status)))
}
const barFilters = computed<BarFilter[]>(() => [
  {
    id: 'show',
    label: 'Show',
    kind: 'choice',
    value: show.value,
    options: [
      { value: 'attention', label: 'Needs attention', count: summary.value.attention },
      { value: 'running', label: 'Running', count: summary.value.running }
    ],
    testPrefix: 'crons-show-'
  }
])
const apply = ({ search, filters }: BarPatch) => {
  if (search !== undefined) query.value = search
  if (filters.show) setValues({ show: filters.show.value })
}
const shown = computed(() => {
  const q = query.value.trim().toLowerCase()
  return monitors.value.filter(
    (m) =>
      (!q || m.slug.toLowerCase().includes(q)) &&
      (!show.value.length || isPicked(m))
  )
})
const isNarrowed = computed(() => !!query.value.trim() || show.value.length > 0)
if (!isDetail) useSentryShown('crons', () => (isNarrowed.value ? shown.value.length : undefined))
// It stands first, so it is what opens by itself.
const rows = computed(() => [
  // Without a job there is nothing to open: the page has the whole width then.
  ...(isNarrowed.value || !monitors.value.length ? [] : [allCronsRow(monitors.value, now.value)]),
  ...cronRows(shown.value, now.value)
])
const asRows = useRowList(() => rows.value, () => isInitialLoading.value)
const clearFilter = () => apply({ search: '', filters: { show: { value: [], not: [] } } })
</script>

<template>
  <div class="crons-page">
    <FilterBar
      v-if="monitors.length && !isDetail"
      v-model:search="query"
      label="cron jobs"
      placeholder="Search jobs"
      :filters="barFilters"
      copy-link
      @apply="apply"
    />

    <StatusPanel
      v-if="error && !monitors.length"
      tone="error"
      title="Could not load cron jobs"
      :text="error"
      action-label="Try again"
      @action="fetchMonitors"
    />

    <StatusPanel
      v-else-if="unsupported"
      title="This server has no cron monitoring"
      text="Cron check-ins need a newer Buggregator server. Update it to see Sentry Crons and ping URL jobs here."
      data-test="crons-unsupported"
    />

    <SkeletonLoader
      v-else-if="isInitialLoading"
      variant="card"
      :rows="6"
      aria-label="Loading cron jobs"
      data-test="crons-loading"
    />

    <!-- No job yet: how to send the first check-in, same guide as the other
         sections (ping URL, Sentry SDKs) with this server's values. -->
    <SetupGuide
      v-else-if="!monitors.length"
      section-id="crons"
      section-title="Crons"
      kicker="Crons"
      data-test="crons-empty"
    />

    <div
      v-else
      class="crons-page__body"
      :class="{ 'crons-page__body--rows': asRows && shown.length }"
    >
      <StatusPanel
        v-if="error"
        tone="error"
        compact
        title="Could not refresh"
        :text="error"
        action-label="Try again"
        @action="fetchMonitors"
      />

      <RowList
        v-if="asRows && shown.length"
        label="Cron jobs"
        :rows="rows"
      />
      <SentryCronTable
        v-else-if="shown.length"
        :monitors="shown"
        :now="now"
      />
      <StatusPanel
        v-else
        compact
        title="No job matches"
        action-label="Clear filter"
        data-test="crons-no-match"
        @action="clearFilter"
      />

      <p class="crons-page__faint">
        Times are in each job's time zone. A job appears with its first check-in; «Missed» is set
        when no check-in comes within the job's margin, «Missed?» when Buggregator was not running
        at that time.
      </p>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.crons-page {
  @apply text-gray-800 dark:text-gray-200;

  display: flex;
  flex-direction: column;
  min-width: 0;
  font-size: 13px;
}

.crons-page__body {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px;
  min-width: 0;
}

.crons-page__body--rows {
  padding: 0;

  .crons-page__faint {
    padding: 0 16px 16px;
  }
}

.crons-page__faint {
  @apply text-gray-500 dark:text-gray-400;

  margin: 0;
  font-size: 12px;
}

@media (max-width: 639px) {
  .crons-page__body {
    padding: 12px;
  }
}
</style>
