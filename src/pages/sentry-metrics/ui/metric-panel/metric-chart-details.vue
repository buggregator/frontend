<script lang="ts" setup>
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { RouteName } from '@/shared/types'
import { SegmentedControl, StatusPanel } from '@/shared/ui'
import { TimeChart } from '@/shared/ui/time-chart'
import {
  drawnStat,
  facts,
  isEmptyChart,
  showOptions,
  splitKeys,
  toChartData,
  toMarkers,
  useChartViewer,
  type ChartChoice,
  type MetricItem
} from '../../lib'
import MetricLinesTable from './metric-lines-table.vue'

// The top of the window: the numbers of the period, what the chart shows, the
// large chart and its lines. `below` gets the drawn lines, for their numbers.
type Props = { item: MetricItem; choice: ChartChoice; picked: number | null }

const props = defineProps<Props>()
const emit = defineEmits<{ choose: [patch: Partial<ChartChoice>]; pick: [time: number, step: number] }>()

const { entry, domain, retry } = useChartViewer(
  () => props.item,
  () => props.choice.split,
  () => true
)
const router = useRouter()

const chart = computed(() => entry.value?.chart ?? null)
const stat = computed(() => (chart.value ? drawnStat(chart.value, props.choice) : null))
const all = computed(() =>
  chart.value ? toChartData(props.item, chart.value, props.choice) : null
)
const hidden = ref<string[]>([])
watch([() => props.item.id, () => props.choice.show, () => props.choice.split], () => {
  hidden.value = []
})
const data = computed(() => {
  if (!all.value || !chart.value || !stat.value) return null
  const series = all.value.series.filter((s) => !hidden.value.includes(s.key))
  return {
    ...all.value,
    series,
    markers: props.item.type === 'distribution' ? toMarkers(chart.value, stat.value) : []
  }
})

const suffix = computed(() => (props.choice.show === 'rate' ? '/s' : ''))
const show = computed({
  get: () => props.choice.show,
  set: (value) => emit('choose', { show: value })
})
const split = computed({
  get: () => props.choice.split,
  set: (value) => emit('choose', { split: value })
})
const splitOptions = computed(() => [
  { value: '', label: 'None' },
  ...splitKeys(props.item).map((key) => ({ value: key, label: key }))
])

const failed = computed(() => !!entry.value?.error && (!chart.value || entry.value.stale))

const note = computed(() => {
  if (props.item.type !== 'distribution' || props.choice.show !== 'percentiles') return ''
  if (stat.value === 'avg') return 'This metric comes without percentiles: the average is shown.'
  const lines = props.choice.split ? 'Each line is the p95 of one value. ' : ''
  return props.item.source === 'otel'
    ? `${lines}Percentiles are estimated from histogram buckets.`
    : lines.trim()
})
const dropped = computed(() =>
  chart.value && chart.value.series_total > chart.value.series.length &&
  !chart.value.series.some((l) => l.other)
    ? chart.value.series_total - chart.value.series.length
    : 0
)

const openTrace = (traceId: string) =>
  router.push({ name: RouteName.SentryTraceDetail, params: { traceId } })
</script>

<template>
  <div
    class="chart-details"
    :aria-busy="entry?.loading || undefined"
  >
    <dl
      v-if="chart"
      class="chart-details__facts"
    >
      <div
        v-for="fact in facts(item, chart)"
        :key="fact.label"
      >
        <dt>{{ fact.label }}</dt>
        <dd>{{ fact.value }}</dd>
      </div>
    </dl>

    <div class="chart-details__controls">
      <SegmentedControl
        v-model="show"
        class="chart-details__scroll"
        :options="showOptions(item)"
        label="Show"
        size="sm"
        test-prefix="metric-show-"
      />
      <template v-if="splitOptions.length > 1">
        <span aria-hidden="true">Split by</span>
        <SegmentedControl
          v-model="split"
          class="chart-details__scroll"
          :options="splitOptions"
          label="Split by"
          size="sm"
          test-prefix="metric-split-"
        />
      </template>
    </div>

    <StatusPanel
      v-if="failed"
      compact
      tone="error"
      title="Could not load this chart"
      :text="entry?.error"
      action-label="Try again"
      @action="retry"
    />
    <StatusPanel
      v-else-if="all && isEmptyChart(all)"
      compact
      :title="item.type === 'counter' ? 'Waiting for the second value' : 'No values in this period'"
      :text="item.type === 'counter' ? 'The chart starts with it.' : ''"
    />
    <template v-else-if="data && all">
      <TimeChart
        :class="{ 'chart-details__chart--stale': entry?.stale }"
        large
        :height="230"
        :data="data"
        :domain="domain"
        :label="item.name"
        :picked="picked"
        :suffix="suffix"
        hint="Click to see its values"
        @pick="emit('pick', $event, data.step)"
        @marker="openTrace"
      />
      <MetricLinesTable
        v-model:hidden="hidden"
        :data="all"
        :title="choice.split || 'Line'"
        :suffix="suffix"
      />
      <p
        v-if="dropped"
        class="chart-details__note"
      >
        {{ dropped }} more {{ dropped === 1 ? 'value is' : 'values are' }} not drawn.
      </p>
      <p
        v-if="note"
        class="chart-details__note"
      >
        {{ note }}
      </p>
    </template>
    <div
      v-else
      class="chart-details__skeleton"
    />

    <slot
      :data="all && !isEmptyChart(all) ? all : null"
      :suffix="suffix"
      :failed="failed"
      :loading="!chart && !failed"
    />
  </div>
</template>

<style lang="scss" scoped>
.chart-details__facts {
  @apply flex flex-wrap gap-x-6 gap-y-1.5 pb-3 text-xs;

  div {
    @apply flex flex-col-reverse;
  }

  dt {
    @apply text-gray-600 dark:text-gray-400;
  }

  dd {
    @apply text-lg font-semibold leading-6 text-gray-900 dark:text-gray-100;
  }
}

.chart-details__controls {
  @apply flex flex-wrap items-center gap-2 mb-3 text-xs text-gray-600 dark:text-gray-300;
}

.chart-details__scroll {
  @apply max-w-full overflow-x-auto;
  scrollbar-width: none;
}

.chart-details__chart--stale {
  opacity: 0.5;
}

.chart-details__note {
  @apply mt-2 text-xs text-gray-600 dark:text-gray-400;
}

.chart-details__skeleton {
  @apply rounded bg-gray-100 dark:bg-gray-700/50;
  height: 230px;
}
</style>
