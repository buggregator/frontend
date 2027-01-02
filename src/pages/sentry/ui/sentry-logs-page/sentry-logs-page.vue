<script lang="ts" setup>
import { useTitle } from '@vueuse/core'
import { storeToRefs } from 'pinia'
import { onMounted, watch } from 'vue'
import { SetupGuide } from '@/widgets/ui'
import {
  useSentryLogs,
  onSentryEvent,
  SentryLogsList,
  useSentryFilters,
  useSentryShown
} from '@/entities/sentry'
import { plainCountOf } from '@/shared/lib/formats/count-text'
import { useEventsStore } from '@/shared/stores'
import { SkeletonLoader, StatusPanel } from '@/shared/ui'

useTitle('Sentry Logs | Buggregator')

const { logs, hasLoaded, error, isInitialLoading, total, page, filters, fetchList } =
  useSentryLogs()

// A chip stands for the levels SDKs send for it
const levelsOfChip: Record<string, string | null> = {
  all: null,
  warn: 'warn,warning',
  error: 'error,fatal'
}

// The level comes from the filter button in the Sentry header (#5980).
const sentryFilters = useSentryFilters()
const toQuery = (level: string) => (level in levelsOfChip ? levelsOfChip[level] : level)
filters.level = toQuery(sentryFilters.logsLevel || 'all')
filters.source = sentryFilters.source || null

watch(
  () => sentryFilters.logsLevel,
  (level) => {
    filters.level = toQuery(level || 'all')
    page.value = 1
    fetchList()
  }
)

watch(
  () => sentryFilters.source,
  (source) => {
    filters.source = source || null
    page.value = 1
    fetchList()
  }
)

const clearFilters = () => {
  sentryFilters.logsLevel = ''
  sentryFilters.source = ''
}

// Refetch on a project or period change: both are mixed into the request in
// use-sentry-requests (`withProject`), but neither triggers reactivity on its
// own. The server keeps traces, logs and metrics per project (frontend#383).
const { activeProjectKey, period } = storeToRefs(useEventsStore())

watch([activeProjectKey, period], () => {
  page.value = 1
  hasLoaded.value = false // a filter change is a user action: show the loading state
  fetchList()
})

useSentryShown('logs', () =>
  hasLoaded.value && (sentryFilters.logsLevel || sentryFilters.source) ? total.value : undefined
)

onMounted(() => {
  fetchList()
})

onSentryEvent(() => {
  fetchList()
}, ['log'])
</script>

<template>
  <div class="sentry-logs-page">
    <StatusPanel
      v-if="error"
      tone="error"
      title="Could not load logs"
      :text="error"
      action-label="Try again"
      @action="fetchList"
    />

    <!-- A failed load says only that: the list would claim nothing matches. -->
    <SkeletonLoader
      v-else-if="isInitialLoading"
      variant="card"
      :rows="6"
      aria-label="Loading logs"
    />

    <SentryLogsList
      v-else-if="logs.length"
      :logs="logs"
    />

    <StatusPanel
      v-else-if="sentryFilters.logsLevel || sentryFilters.source"
      title="No logs match"
      text="No line in this period fits the level and the source."
      action-label="Clear filters"
      data-test="sentry-logs-no-match"
      @action="clearFilters"
    />

    <SetupGuide
      v-else
      section-id="sentry-logs"
      section-title="Logs"
      kicker="Logs"
    />

    <div
      v-if="!error && !isInitialLoading && total > 0"
      class="sentry-logs-page__footer"
    >
      {{ plainCountOf(total, 'log') }}
    </div>
  </div>
</template>

<style lang="scss" scoped>
.sentry-logs-page {
  @apply flex flex-col h-full;
}

.sentry-logs-page__footer {
  @apply text-center py-3 text-xs text-gray-500 dark:text-gray-400;
  @apply border-t border-gray-100 dark:border-gray-800;
}
</style>
