<script lang="ts" setup>
import { watch } from 'vue'
import { SentryMetricsList, useSentryMetrics } from '@/entities/sentry'
import { StatusPanel } from '@/shared/ui'
import type { MetricFilters } from '../../lib'

// The single values as they came, newest first: the page's second view.
type Props = {
  filters: MetricFilters
  // Changes when the page wants the list read again.
  version: number
}

const props = defineProps<Props>()

const { metrics, error, isInitialLoading, total, page, filters: request, fetchList } =
  useSentryMetrics()

watch(
  () => props.filters,
  (f) => {
    request.search = f.q || null
    request.type = f.type || null
    request.source = f.source || null
    request.service = f.service || null
    page.value = 1
    fetchList()
  },
  { immediate: true, deep: true }
)
watch(() => props.version, fetchList)
</script>

<template>
  <StatusPanel
    v-if="error"
    tone="error"
    title="Could not load the values"
    :text="error"
    action-label="Try again"
    @action="fetchList"
  />
  <div
    v-else
    class="metrics-values"
  >
    <SentryMetricsList
      :metrics="metrics"
      :loading="isInitialLoading"
    />
    <p
      v-if="total > metrics.length"
      class="metrics-values__footer"
    >
      The newest {{ metrics.length }} of {{ total.toLocaleString('en-US') }} values. Open a metric
      to see its older ones.
    </p>
  </div>
</template>

<style lang="scss" scoped>
.metrics-values__footer {
  @apply py-3 text-center text-xs text-gray-600 dark:text-gray-400;
}
</style>
