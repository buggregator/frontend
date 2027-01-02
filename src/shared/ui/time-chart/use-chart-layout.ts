import { computed, type Ref } from 'vue'
import { chartValue, tickBase } from './format-value'
import { axisTicks, tickText, timeTicks, valueRange } from './scale'
import type { ChartDomain, TimeChartData } from './types'

type Input = {
  data: Ref<TimeChartData>
  domain: Ref<ChartDomain>
  width: Ref<number>
  height: Ref<number>
  // The large chart: more value ticks, names of the restarts.
  large: Ref<boolean>
}

const BOTTOM = 20
const RIGHT = 8
const TICK_CHAR = 6.4

// The plot's box, its scales and ticks.
export const useChartLayout = ({ data, domain, width, height, large }: Input) => {
  const valueLabels = computed(() => {
    const { unit } = data.value
    const base = tickBase(unit, valueRange(data.value)?.high ?? 0)
    const ticks = axisTicks(data.value, large.value ? 5 : 2, base)
    return ticks.map((value) => ({ value, text: chartValue(value, data.value) }))
  })

  const box = computed(() => {
    const longest = Math.max(...valueLabels.value.map((l) => l.text.length))
    const left = Math.max(large.value ? 44 : 34, Math.ceil(longest * TICK_CHAR) + 10)
    const top = large.value ? 18 : 8
    return {
      left,
      top,
      right: Math.max(left + 1, width.value - RIGHT),
      bottom: height.value - BOTTOM
    }
  })

  const x = (t: number) => {
    const { from, to } = domain.value
    const { left, right } = box.value
    return left + ((t - from) / Math.max(1, to - from)) * (right - left)
  }
  const y = (v: number) => {
    const labels = valueLabels.value
    const low = labels[0].value
    const high = labels[labels.length - 1].value
    const { top, bottom } = box.value
    return bottom - ((v - low) / (high - low || 1)) * (bottom - top)
  }
  const timeAt = (px: number) => {
    const { from, to } = domain.value
    const { left, right } = box.value
    return from + ((px - left) / (right - left)) * (to - from)
  }

  const timeLabels = computed(() => {
    const { gap, ticks } = timeTicks(domain.value, box.value.right - box.value.left)
    // No label under the value axis' own text or over the edge.
    return ticks
      .map((t) => ({ x: x(t), text: tickText(t, gap) }))
      .filter((l) => l.x > box.value.left + 12 && l.x < box.value.right - 10)
  })

  return { box, valueLabels, timeLabels, x, y, timeAt }
}
