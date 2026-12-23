<script lang="ts" setup>
import type { SentryTrace } from '@/entities/sentry/types'
import { RouteName } from '@/shared/types'
import { clockText, formatValue } from '@/shared/ui/time-chart'

// Traces of the metric's service in the picked step. They match by time, not
// by an exact link: the heading says «at this time».
type Props = { traces: SentryTrace[]; total: number; service: string; loading?: boolean }

defineProps<Props>()

const time = (trace: SentryTrace) => clockText(Date.parse(trace.received_at) / 1000, true)
</script>

<template>
  <section
    class="metric-traces"
    data-test="metric-traces"
  >
    <h3 class="metric-traces__title">
      {{ service ? `Traces of ${service} at this time` : 'Traces at this time' }}
      <small v-if="traces.length">{{ total }}, errors and slowest first</small>
    </h3>
    <RouterLink
      v-for="trace in traces"
      :key="trace.trace_id"
      class="metric-traces__row"
      :to="{ name: RouteName.SentryTraceDetail, params: { traceId: trace.trace_id } }"
    >
      <span class="metric-traces__name">
        <span
          v-if="trace.error_count > 0"
          class="metric-traces__error"
        >error</span>
        {{ trace.transaction_name }}
      </span>
      <span class="metric-traces__number">{{ formatValue(trace.duration_ms, 'ms') }}</span>
      <small>{{ time(trace) }}</small>
      <small class="metric-traces__id">{{ trace.trace_id.slice(0, 8) }}</small>
    </RouterLink>
    <p
      v-if="loading"
      class="metric-traces__loading"
      role="status"
    >
      {{ traces.length ? 'Looking for traces with errors…' : 'Loading traces…' }}
    </p>
  </section>
</template>

<style lang="scss" scoped>
@use '../metrics' as m;

.metric-traces__title {
  @apply flex flex-wrap items-center gap-x-2 mt-4 mb-1 min-h-7 font-semibold;
  font-size: 13px;

  small {
    @apply text-xs font-normal text-gray-600 dark:text-gray-400;
  }
}

.metric-traces__loading {
  @apply py-1.5 text-xs text-gray-600 dark:text-gray-400;
}

.metric-traces__row {
  @include m.focus;
  @apply grid gap-x-3 px-2 py-1.5 text-xs border-b border-gray-200 dark:border-gray-700;
  @apply hover:bg-gray-100 dark:hover:bg-gray-700/50;
  grid-template-columns: minmax(0, 1fr) auto;

  small {
    @apply text-xs text-gray-600 dark:text-gray-400;
  }
}

.metric-traces__name {
  @apply truncate;
}

.metric-traces__number,
.metric-traces__id {
  @apply text-right tabular-nums;
}

.metric-traces__id {
  @apply font-mono;
}

.metric-traces__error {
  @apply inline-block mr-1 px-1 rounded-sm border;
  @apply text-red-700 dark:text-red-300 border-red-300 dark:border-red-500/40;
  @apply bg-red-50 dark:bg-red-500/10;
  font-size: 11px;
  line-height: 16px;
}
</style>
