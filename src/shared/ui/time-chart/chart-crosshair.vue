<script lang="ts" setup>
import { computed } from 'vue'
import { stepAt } from './scale'
import type { TimeChartData } from './types'
import { useChartHover } from './use-chart-hover'

// The vertical line at the time under the pointer. Its own component: moving
// the pointer redraws the lines of the page's charts, not the charts.
type Props = { data: TimeChartData; x: (t: number) => number; top: number; bottom: number }

const props = defineProps<Props>()
const hover = useChartHover()

const at = computed(() => {
  if (!hover.value) return null
  const i = stepAt(props.data, hover.value.time)
  return i < 0 ? null : props.x(props.data.from + (i + 0.5) * props.data.step)
})
</script>

<template>
  <line
    v-if="at != null"
    class="chart-crosshair"
    :x1="at"
    :x2="at"
    :y1="top - 2"
    :y2="bottom"
    data-test="chart-crosshair"
  />
</template>

<style lang="scss" scoped>
.chart-crosshair {
  stroke: var(--chart-text);
  stroke-opacity: 0.55;
  pointer-events: none;
}
</style>
