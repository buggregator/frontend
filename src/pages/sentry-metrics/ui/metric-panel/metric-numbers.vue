<script lang="ts" setup>
import { computed } from 'vue'
import { formatValue, stepText, type TimeChartData } from '@/shared/ui/time-chart'

// The chart as numbers: a row per step, the newest first. A press on the time
// picks the step, as a press on the chart does.
type Props = { data: TimeChartData; suffix?: string; picked: number | null }

const props = withDefaults(defineProps<Props>(), { suffix: '' })
const emit = defineEmits<{ pick: [time: number, step: number] }>()

const text = (v: number | null | undefined) =>
  v == null ? '–' : `${formatValue(v, props.data.unit)}${props.suffix}`
// Steps nothing came in say nothing: left out.
const rows = computed(() => {
  const { from, step, steps, series } = props.data
  return Array.from({ length: steps }, (_, i) => ({
    time: from + i * step,
    values: series.map((s) => ({ key: s.key, text: text(s.points[i]), known: s.points[i] != null }))
  }))
    .filter((row) => row.values.some((v) => v.known))
    .reverse()
})
</script>

<template>
  <table class="metric-numbers">
    <thead>
      <tr>
        <th>Time</th>
        <th
          v-for="s in data.series"
          :key="s.key"
        >
          {{ s.label || 'Value' }}
        </th>
      </tr>
    </thead>
    <tbody>
      <tr
        v-for="row in rows"
        :key="row.time"
        :class="{ 'metric-numbers__picked': row.time === picked }"
        data-test="metric-number"
      >
        <td>
          <button
            type="button"
            class="metric-numbers__time"
            :aria-pressed="row.time === picked"
            title="Its traces and single values"
            @click="emit('pick', row.time, data.step)"
          >
            {{ stepText(row.time, data.step) }}
          </button>
        </td>
        <td
          v-for="v in row.values"
          :key="v.key"
        >
          {{ v.text }}
        </td>
      </tr>
    </tbody>
  </table>
</template>

<style lang="scss" scoped>
@use '../metrics' as m;

.metric-numbers {
  @include m.table;

  th:not(:first-child),
  td:not(:first-child) {
    @apply font-mono text-right whitespace-nowrap;
  }
}

.metric-numbers__picked {
  background: var(--chosen);
}

.metric-numbers__time {
  @include m.link;
  @apply font-mono font-normal text-left;
}
</style>
