<script lang="ts" setup>
import type { ChartKind, ChartSeries } from './types'

// The names of a chart's lines or bars with their colours.
type Props = { series: ChartSeries[]; kind: ChartKind }

defineProps<Props>()
</script>

<template>
  <ul class="chart-legend">
    <li
      v-for="s in series"
      :key="s.key"
      class="chart-legend__item"
    >
      <span
        class="chart-legend__swatch"
        :class="{ 'chart-legend__swatch--line': kind !== 'bar' }"
        :style="{ background: s.color }"
      />
      <span class="chart-legend__label">{{ s.label }}</span>
    </li>
  </ul>
</template>

<style lang="scss" scoped>
@use './chart-tokens' as chart;

.chart-legend {
  @include chart.tokens;
  @apply flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-gray-600 dark:text-gray-400;
}

.chart-legend__item {
  @apply inline-flex items-center gap-1.5 min-w-0;
}

.chart-legend__swatch {
  @apply flex-none w-2.5 h-2.5 rounded-sm;
}

.chart-legend__swatch--line {
  width: 14px;
  height: 3px;
}

.chart-legend__label {
  @apply truncate;
  max-width: 10rem;
}
</style>
