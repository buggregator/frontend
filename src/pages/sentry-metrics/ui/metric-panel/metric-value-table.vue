<script lang="ts" setup>
import { computed } from 'vue'
import type { SentryMetric } from '@/entities/sentry/types'
import { RouteName } from '@/shared/types'
import { isRunningTotal, toValueRows, type MetricItem } from '../../lib'

// The single values behind the chart, as the application sent them.
type Props = { item: MetricItem; values: SentryMetric[] }

const props = defineProps<Props>()

const rows = computed(() => toValueRows(props.item, props.values))
const isTotal = computed(() => isRunningTotal(props.item))
// An OpenTelemetry histogram point holds the average since the app started.
const isHistogram = computed(() => rows.value.some((r) => r.count !== null))
const withAttributes = computed(() => rows.value.some((r) => r.attributes.length))
const withTraces = computed(() => rows.value.some((r) => r.traceId))
const valueTitle = computed(() =>
  isTotal.value ? 'Total sent' : isHistogram.value ? 'Average so far' : 'Value'
)
</script>

<template>
  <div class="metric-values-table">
    <table>
      <thead>
        <tr>
          <th>Time</th>
          <th class="metric-values-table__number">
            {{ valueTitle }}
          </th>
          <th
            v-if="isTotal"
            class="metric-values-table__number"
          >
            Change
          </th>
          <th
            v-if="isHistogram"
            class="metric-values-table__number"
          >
            Measurements
          </th>
          <th v-if="withAttributes">
            Attributes
          </th>
          <th v-if="withTraces">
            Trace
          </th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="row in rows"
          :key="row.id"
          data-test="metric-value"
        >
          <td class="metric-values-table__mono">
            {{ row.time }}
          </td>
          <td class="metric-values-table__number">
            {{ row.value }}
          </td>
          <td
            v-if="isTotal"
            class="metric-values-table__number"
          >
            {{ row.change ?? '—' }}
          </td>
          <td
            v-if="isHistogram"
            class="metric-values-table__number"
          >
            {{ row.count ?? '—' }}
          </td>
          <td v-if="withAttributes">
            <span
              class="metric-values-table__attributes"
              :title="row.attributes.map((a) => `${a.key}=${a.value}`).join('\n')"
            >
              {{ row.attributes.map((a) => `${a.key}=${a.value}`).join(' ') || '—' }}
            </span>
          </td>
          <td v-if="withTraces">
            <RouterLink
              v-if="row.traceId"
              class="metric-values-table__trace"
              :to="{ name: RouteName.SentryTraceDetail, params: { traceId: row.traceId } }"
            >
              {{ row.traceId.slice(0, 8) }}
            </RouterLink>
            <template v-else>
              —
            </template>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<style lang="scss" scoped>
@use '../metrics' as m;

.metric-values-table {
  @apply overflow-x-auto;

  table {
    @include m.table;
  }

  td {
    @apply whitespace-nowrap;
  }

  .metric-values-table__number {
    @apply text-right;
  }
}

.metric-values-table__mono,
.metric-values-table__attributes {
  @apply font-mono;
  font-variant-ligatures: none;
}

.metric-values-table__attributes {
  @apply block truncate;
  max-width: 12rem;
}

.metric-values-table__trace {
  @include m.link;
  @apply inline-flex items-center font-mono;
}
</style>
