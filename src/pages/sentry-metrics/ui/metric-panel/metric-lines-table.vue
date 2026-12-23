<script lang="ts" setup>
import { computed } from 'vue'
import type { TimeChartData } from '@/shared/ui/time-chart'
import { lineStats } from '../../lib'

// The legend of the large chart as a table; a click on a name hides its line.
type Props = { data: TimeChartData; title: string; suffix?: string }

const props = withDefaults(defineProps<Props>(), { suffix: '' })
const hidden = defineModel<string[]>('hidden', { default: () => [] })

const rows = computed(() => props.data.series.map((s) => lineStats(s, props.data, props.suffix)))
const isHidden = (key: string) => hidden.value.includes(key)
const toggle = (key: string) => {
  hidden.value = isHidden(key) ? hidden.value.filter((k) => k !== key) : [...hidden.value, key]
}
</script>

<template>
  <table class="metric-lines">
    <thead>
      <tr>
        <th>{{ title }}</th>
        <th>Last</th>
        <th>Average</th>
        <th class="metric-lines__wide">
          Lowest
        </th>
        <th>Highest</th>
      </tr>
    </thead>
    <tbody>
      <tr
        v-for="row in rows"
        :key="row.key"
      >
        <td>
          <button
            type="button"
            class="metric-lines__name"
            :aria-pressed="!isHidden(row.key)"
            title="Show or hide"
            @click="toggle(row.key)"
          >
            <span
              class="metric-lines__swatch"
              :class="{ 'metric-lines__swatch--line': data.kind !== 'bar' }"
              :style="{ background: row.color }"
            />
            <span class="metric-lines__label">{{ row.label }}</span>
          </button>
        </td>
        <td>{{ row.last }}</td>
        <td>{{ row.average }}</td>
        <td class="metric-lines__wide">
          {{ row.lowest }}
        </td>
        <td>{{ row.highest }}</td>
      </tr>
    </tbody>
  </table>
</template>

<style lang="scss" scoped>
@use 'src/shared/ui/time-chart/chart-tokens' as chart;
@use '../metrics' as m;

.metric-lines {
  @include chart.tokens;
  @include m.table;

  th:not(:first-child),
  td:not(:first-child) {
    @apply text-right whitespace-nowrap;
  }
}

.metric-lines__name {
  @include m.focus;
  @apply flex items-center gap-2 min-h-6 min-w-0 rounded-sm text-left;

  &[aria-pressed='false'] {
    @apply line-through opacity-60;
  }

  @media (max-width: 639px) {
    min-height: 44px;
  }
}

.metric-lines__swatch {
  @apply flex-none w-2.5 h-2.5 rounded-sm;
}

.metric-lines__swatch--line {
  width: 14px;
  height: 3px;
}

.metric-lines__label {
  @apply truncate;
  max-width: 12rem;
}

@media (max-width: 639px) {
  .metric-lines__wide {
    display: none;
  }
}
</style>
