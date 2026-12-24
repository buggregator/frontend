<script lang="ts" setup>
import { computed } from 'vue'
import { formatValue } from './format-value'
import { stepAt, stepText } from './scale'
import type { TimeChartData } from './types'
import { useChartHover } from './use-chart-hover'

// The values of the step under the pointer (or the arrow keys), beside it.
type Props = {
  data: TimeChartData
  source: string
  suffix: string
  hint: string
  // The chart: in an open dialog the tooltip must be inside it to be seen.
  anchor?: HTMLElement | null
}

const props = defineProps<Props>()
const hover = useChartHover()
const home = computed(() => props.anchor?.closest('dialog') ?? 'body')

const WIDTH = 230
const EDGE = 8

const step = computed(() =>
  hover.value?.source === props.source ? stepAt(props.data, hover.value.time) : -1
)

const text = (v: number | null) => {
  const value = formatValue(v, props.data.unit)
  return v == null ? value : `${value}${props.suffix}`
}

const rows = computed(() => {
  const i = step.value
  const { series, kind, band } = props.data
  const list = series
    .filter((s) => s.points[i] != null)
    .map((s) => ({ key: s.key, label: s.label, color: s.color, value: text(s.points[i]) }))
  if (kind === 'bar' && list.length > 1) {
    const sum = series.reduce((total, s) => total + (s.points[i] ?? 0), 0)
    list.push({ key: 'total', label: 'total', color: 'transparent', value: text(sum) })
  }
  if (band?.low[i] != null) {
    const value = `${text(band.low[i])} – ${text(band.high[i])}`
    list.push({ key: 'band', label: 'lowest – highest', color: 'transparent', value })
  }
  return list
})

const notes = computed(() => {
  const i = step.value
  const { from, step: size, restarts, partial, steps } = props.data
  const restarted = restarts.some((t) => t >= from + i * size && t < from + (i + 1) * size)
  return [
    restarted ? 'The app restarted here. Counted from zero again.' : '',
    partial && i === steps - 1 ? 'This step is still filling.' : '',
    props.hint
  ].filter(Boolean)
})

const title = computed(() =>
  stepText(props.data.from + step.value * props.data.step, props.data.step)
)

const position = computed(() => {
  if (!hover.value) return {}
  const { x, y } = hover.value
  const beside = x + 14 + WIDTH > window.innerWidth ? x - 14 - WIDTH : x + 14
  const height = 48 + 20 * (rows.value.length + notes.value.length)
  const top = Math.min(y + 12, window.innerHeight - height - EDGE)
  return { left: `${Math.max(EDGE, beside)}px`, top: `${Math.max(EDGE, top)}px` }
})
</script>

<template>
  <Teleport :to="home">
    <div
      v-if="step >= 0"
      class="chart-tooltip"
      :style="position"
      role="status"
      data-test="chart-tooltip"
    >
      <p class="chart-tooltip__time">
        {{ title }}
      </p>
      <p
        v-for="row in rows"
        :key="row.key"
        class="chart-tooltip__row"
      >
        <span
          class="chart-tooltip__swatch"
          :style="{ background: row.color }"
        />
        <b>{{ row.value }}</b>
        <span class="chart-tooltip__label">{{ row.label }}</span>
      </p>
      <p v-if="!rows.length">
        No values in this step
      </p>
      <p
        v-for="note in notes"
        :key="note"
        class="chart-tooltip__note"
      >
        {{ note }}
      </p>
    </div>
  </Teleport>
</template>

<style lang="scss" scoped>
@use './chart-tokens' as chart;

.chart-tooltip {
  @include chart.tokens;
  @apply fixed px-2.5 py-2 rounded-md border text-xs pointer-events-none;
  @apply bg-white dark:bg-gray-800 border-gray-300 dark:border-gray-600;
  @apply text-gray-800 dark:text-gray-100 shadow-card-hover;
  z-index: var(--z-popover);
  max-width: 230px;
}

.chart-tooltip__time {
  @apply mb-1 text-gray-600 dark:text-gray-300;
}

.chart-tooltip__row {
  @apply flex items-center gap-1.5 leading-5;

  b {
    @apply font-semibold tabular-nums whitespace-nowrap;
  }
}

.chart-tooltip__swatch {
  @apply flex-none rounded-sm;
  width: 12px;
  height: 3px;
}

.chart-tooltip__label {
  @apply min-w-0 truncate text-gray-600 dark:text-gray-300;
}

.chart-tooltip__note {
  @apply mt-1 text-gray-600 dark:text-gray-300;
}
</style>
