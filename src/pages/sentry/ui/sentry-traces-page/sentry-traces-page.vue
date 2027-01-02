<script lang="ts" setup>
import { storeToRefs } from 'pinia'
import { onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { SetupGuide } from '@/widgets/ui'
import {
  useSentryTraces,
  onSentryEvent,
  ServiceMap,
  TracePreviewCard,
  useSentryFilters,
  useSentryShown
} from '@/entities/sentry'
import { plainCountOf } from '@/shared/lib/formats/count-text'
import { usePaneTitle } from '@/shared/lib/shell'
import { useEventsStore } from '@/shared/stores'
import { SkeletonLoader, StatusPanel } from '@/shared/ui'

usePaneTitle('Sentry Traces | Buggregator')

const { traces, hasLoaded, error, isInitialLoading, total, filters, fetchList } = useSentryTraces()

// List or service map, the source, the service: from the bar above (#6543).
const sentryFilters = useSentryFilters()

// ?service=: traces through one service, from the map's «Traces» button (#6544).
const route = useRoute()
const router = useRouter()
const serviceOf = () => (typeof route.query.service === 'string' && route.query.service ? route.query.service : null)
filters.service = serviceOf()
watch(serviceOf, (service) => {
  if (service === filters.service) return
  filters.service = service
  hasLoaded.value = false
  fetchList()
})
const clearService = () => {
  const query = { ...route.query }
  delete query.service
  router.push({ query })
}
// Sentry SDK / OpenTelemetry / both (#6523).
filters.source = sentryFilters.source || null
watch(
  () => sentryFilters.source,
  (source) => {
    filters.source = source || null
    hasLoaded.value = false
    fetchList()
  }
)

// Refetch on a project or period change: both are mixed into the request in
// use-sentry-requests (`withProject`), but neither triggers reactivity on its
// own. The server keeps traces, logs and metrics per project (frontend#383).
const { activeProjectKey, period } = storeToRefs(useEventsStore())

watch([activeProjectKey, period], () => {
  hasLoaded.value = false // a filter change is a user action: show the loading state
  fetchList()
})

useSentryShown('traces', () =>
  hasLoaded.value && (filters.service || sentryFilters.source) ? total.value : undefined
)

onMounted(() => {
  fetchList()
})

onSentryEvent(() => {
  fetchList()
}, ['trace'])
</script>

<template>
  <div class="sentry-traces-page">
    <div
      v-if="sentryFilters.tracesView !== 'map'"
      class="sentry-traces-page__list"
    >
      <SkeletonLoader
        v-if="isInitialLoading"
        variant="card"
        :rows="6"
        aria-label="Loading traces"
      />

      <StatusPanel
        v-else-if="error"
        tone="error"
        title="Could not load traces"
        :text="error"
        action-label="Try again"
        @action="fetchList"
      />

      <template v-else-if="traces.length > 0">
        <TracePreviewCard
          v-for="trace in traces"
          :key="trace.trace_id"
          :trace="trace"
        />
      </template>

      <StatusPanel
        v-else-if="filters.service"
        title="No traces match"
        :text="`No traces through ${filters.service} in this period.`"
        action-label="Show all services"
        data-test="traces-none-for-service"
        @action="clearService"
      />

      <StatusPanel
        v-else-if="sentryFilters.source"
        title="No traces match"
        text="No traces from this source in this period."
        action-label="Show all sources"
        data-test="traces-none-for-source"
        @action="sentryFilters.source = ''"
      />

      <SetupGuide
        v-else
        section-id="traces"
        section-title="Traces"
        kicker="Traces"
      />

      <div
        v-if="!isInitialLoading && total > 0"
        class="sentry-traces-page__footer"
      >
        {{ plainCountOf(total, 'trace') }}
      </div>
    </div>

    <div
      v-else
      class="sentry-traces-page__map"
    >
      <ServiceMap />
    </div>
  </div>
</template>

<style lang="scss" scoped>
.sentry-traces-page {
  @apply flex flex-col h-full;
}
.sentry-traces-page__list {
  @apply flex-1 divide-y divide-gray-200 dark:divide-gray-700;
}
.sentry-traces-page__map {
  @apply flex-1;
}
.sentry-traces-page__footer {
  @apply text-center py-3 text-xs text-gray-500 dark:text-gray-400 border-t border-gray-200 dark:border-gray-700;
}
</style>
