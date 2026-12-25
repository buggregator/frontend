<script lang="ts" setup>
import { storeToRefs } from 'pinia'
import { computed, ref, watch } from 'vue'
import { SetupGuide } from '@/widgets/ui'
import {
  queueRows,
  SentryQueueTable,
  useCronClock,
  useQueueJobs,
  useQueueSummary,
  useSentryShown
} from '@/entities/sentry'
import { usePaneTitle, useRowList } from '@/shared/lib/shell'
import { PERIOD_OPTIONS, useEventsStore } from '@/shared/stores'
import { PeriodSelect, RowList, SkeletonLoader, StatusPanel } from '@/shared/ui'
import { FilterBar, type BarFilter, type BarPatch } from '@/shared/ui/fields/filter-bar'
import { useQueryFilters } from '@/shared/ui/fields/filter-bar/use-query-filters'

usePaneTitle('Sentry Queues | Buggregator')

// The Queues tab (#6713): jobs from `queue.process` transactions. Live
// through `sentry.stored` kind `trace`, and on coming back to the browser tab.
const eventsStore = useEventsStore()
const { period } = storeToRefs(eventsStore)

// In the URL: ?queue=emails&status=failed.
const { values, setValues } = useQueryFilters(['queue', 'status'])
const queue = computed(() => values.value.queue[0] ?? '')
// The server takes one: a new pick replaces the old one.
const status = computed(() => {
  const picked = values.value.status[0]
  return picked === 'failed' || picked === 'retried' ? picked : ''
})

const { summary, unsupported, fetchSummary } = useQueueSummary()
const { jobs, isInitialLoading, error, total, hasMore, loadingMore, loadMore, refresh } =
  useQueueJobs({
    queue,
    status
  })
const now = useCronClock()

const periodLabel = computed(
  () => PERIOD_OPTIONS.find((o) => o.value === period.value)?.label.toLowerCase() ?? period.value
)
const filtered = computed(() => queue.value !== '' || status.value !== '')
useSentryShown('queues', () =>
  filtered.value && !isInitialLoading.value ? total.value : undefined
)
// Once there was a list, its filters stay while the next one loads.
const hadList = ref(false)
watch(
  () => filtered.value || jobs.value.length > 0,
  (has) => has && (hadList.value = true),
  { immediate: true }
)
const isFirstLoading = computed(() => isInitialLoading.value && !hadList.value)
const isNothing = computed(() => !isInitialLoading.value && !jobs.value.length && !filtered.value)
const queues = computed(() => summary.value?.queues ?? [])
const barFilters = computed<BarFilter[]>(() => [
  {
    id: 'status',
    label: 'Status',
    kind: 'choice',
    value: status.value ? [status.value] : [],
    options: [
      { value: 'failed', label: 'Failed', count: summary.value?.failed },
      { value: 'retried', label: 'Retried', count: summary.value?.retried }
    ],
    testPrefix: 'queues-status-'
  },
  // One queue on the server and no pick: nothing to choose from.
  ...(queues.value.length > 1 || queue.value
    ? [
        {
          id: 'queue',
          label: 'Queue',
          kind: 'multi' as const,
          single: true,
          value: queue.value ? [queue.value] : [],
          options: queues.value
            .filter((q) => q.queue)
            .map((q) => ({ value: q.queue, count: q.jobs }))
        }
      ]
    : [])
])
const apply = ({ filters }: BarPatch) =>
  setValues(Object.fromEntries(Object.entries(filters).map(([id, state]) => [id, state.value.slice(-1)])))
const clearFilter = () => setValues({ queue: [], status: [] })
const rows = computed(() => queueRows(jobs.value, now.value))
const asRows = useRowList(() => rows.value, () => isInitialLoading.value)
const retry = () => {
  fetchSummary()
  refresh()
}
const showAllTime = () => eventsStore.setPeriod('all')
</script>

<template>
  <div class="queues-page">
    <FilterBar
      v-if="!unsupported"
      label="queue jobs"
      :filters="barFilters"
      copy-link
      @apply="apply"
    >
      <template #end><PeriodSelect /></template>
    </FilterBar>

    <StatusPanel
      v-if="unsupported"
      title="This server has no queue jobs"
      text="Queue jobs need a newer Buggregator server. Update it to see the jobs of your queue workers here."
      data-test="queues-unsupported"
    />

    <StatusPanel
      v-else-if="error && !jobs.length"
      tone="error"
      title="Could not load queue jobs"
      :text="error"
      action-label="Try again"
      @action="retry"
    />

    <!-- A filter keeps the toolbar: its own loading is in the body. -->
    <SkeletonLoader
      v-else-if="isFirstLoading"
      variant="card"
      :rows="6"
      aria-label="Loading queue jobs"
      data-test="queues-loading"
    />

    <!-- No job in all time: how to turn queue tracing on. -->
    <SetupGuide
      v-else-if="isNothing && period === 'all'"
      section-id="queues"
      section-title="Queues"
      kicker="Sentry · Queues"
      data-test="queues-empty"
    />

    <StatusPanel
      v-else-if="isNothing"
      :title="`No queue jobs in the ${periodLabel}`"
      text="Pick a longer period, or open «How to connect» in the header to turn queue tracing on."
      action-label="Show all time"
      data-test="queues-empty-period"
      @action="showAllTime"
    />

    <div
      v-else
      class="queues-page__body"
      :class="{ 'queues-page__body--rows': asRows && jobs.length }"
    >
      <StatusPanel
        v-if="error"
        tone="error"
        compact
        title="Could not refresh"
        :text="error"
        action-label="Try again"
        @action="retry"
      />

      <SkeletonLoader
        v-if="isInitialLoading"
        variant="card"
        :rows="6"
        aria-label="Loading queue jobs"
      />
      <RowList
        v-else-if="asRows && jobs.length"
        label="Queue jobs"
        :rows="rows"
      />
      <SentryQueueTable
        v-else-if="jobs.length"
        :jobs="jobs"
        :now="now"
        :average-ms="summary?.avg_duration_ms"
      />
      <StatusPanel
        v-else
        compact
        title="No job matches"
        action-label="Clear filter"
        data-test="queues-no-match"
        @action="clearFilter"
      />

      <div v-if="hasMore" class="queues-page__more">
        <button
          type="button"
          class="queues-page__more-btn"
          :disabled="loadingMore"
          data-test="queues-more"
          @click="loadMore"
        >
          {{ loadingMore ? 'Loading…' : `Show more (${total - jobs.length} left)` }}
        </button>
      </div>

      <p class="queues-page__faint">
        A job appears when an attempt ends: running jobs are not shown. «Failed» is the last
        attempt's status; whether the worker will try again is not sent by Sentry, and neither is
        the job payload. Retries are run by your queue worker: Buggregator shows them, it does not
        retry jobs.
      </p>
    </div>
  </div>
</template>

<style lang="scss" scoped>
@use 'src/pages/sentry/ui/sentry-crons-page/crons-page' as cp;

.queues-page {
  @apply text-gray-800 dark:text-gray-200;

  display: flex;
  flex-direction: column;
  min-width: 0;
  font-size: 13px;
}

.queues-page__body {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px;
  min-width: 0;
}

.queues-page__body--rows {
  padding: 0;

  .queues-page__faint,
  .queues-page__more {
    padding: 0 16px 16px;
  }
}

.queues-page__more-btn {
  @include cp.focus-ring;
  @apply text-blue-700 dark:text-blue-300;

  background: none;
  border: 0;
  padding: 0;
  font-size: 12px;
  text-decoration: underline;
  text-underline-offset: 2px;
  cursor: pointer;

  &:disabled {
    cursor: default;
    opacity: 0.6;
  }
}

.queues-page__faint {
  @apply text-gray-500 dark:text-gray-400;

  margin: 0;
  font-size: 12px;
}

@media (max-width: 639px) {
  .queues-page__body {
    padding: 12px;
  }
}
</style>
