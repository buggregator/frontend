<script lang="ts" setup>
import { useElementSize } from '@vueuse/core'
import { computed, ref, toRef, useId } from 'vue'
import ChartCrosshair from './chart-crosshair.vue'
import ChartTooltip from './chart-tooltip.vue'
import { chartValue } from './format-value'
import { filledStep, stepAt } from './scale'
import { bandPath, barRects, linePath, lonePoints, stepPath, type Scale } from './shapes'
import type { ChartDomain, TimeChartData } from './types'
import { useChartHover } from './use-chart-hover'
import { useChartLayout } from './use-chart-layout'

// Values over time as bars, lines or a step line, in plain SVG. Colours are
// the tokens of _chart-tokens.scss. The pointer and the arrow keys show the
// values of a step; a click or Enter picks it.
type Props = {
  data: TimeChartData
  domain: ChartDomain
  // What the chart shows, for screen readers.
  label: string
  height?: number
  large?: boolean
  // Start of the picked step, Unix seconds.
  picked?: number | null
  // Written after each value: «/s».
  suffix?: string
  // What a click does, the tooltip's last line.
  hint?: string
  // false: a step is only looked at.
  pickable?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  height: 112,
  picked: null,
  suffix: '',
  hint: '',
  pickable: true
})
const emit = defineEmits<{ pick: [time: number]; marker: [id: string] }>()

const id = useId()
const root = ref<HTMLElement | null>(null)
const { width: measured } = useElementSize(root)
const width = computed(() => measured.value || 300)

const { box, valueLabels, timeLabels, x, y, timeAt } = useChartLayout({
  data: toRef(props, 'data'),
  domain: toRef(props, 'domain'),
  width,
  height: toRef(props, 'height'),
  large: toRef(props, 'large')
})
const scale: Scale = { x, y }

const bars = computed(() => (props.data.kind === 'bar' ? barRects(props.data, scale) : []))
const band = computed(() => (props.data.band ? bandPath(props.data, scale) : ''))
const lines = computed(() =>
  props.data.kind === 'bar'
    ? []
    : props.data.series.map((s) => ({
        key: s.key,
        color: s.color,
        d: (props.data.kind === 'step' ? stepPath : linePath)(props.data, s.points, scale),
        dots: props.data.kind === 'step' ? [] : lonePoints(props.data, s.points, scale)
      }))
)

const inDomain = (t: number) => t >= props.domain.from && t <= props.domain.to
// Restarts close together share one word.
const RESTART_ROOM = 60
const restarts = computed(() => {
  let named = -Infinity
  return props.data.restarts.filter(inDomain).map((t) => {
    const at = x(t)
    const late = at > box.value.right - RESTART_ROOM
    const hasName = props.large && at - named >= RESTART_ROOM
    if (hasName) named = at
    return { t, x: at, textX: late ? at - 5 : at + 5, anchor: late ? 'end' : 'start', hasName }
  })
})
const markers = computed(() =>
  (props.data.markers ?? []).filter((m) => inDomain(m.t)).map((m) => ({
    ...m,
    x: x(m.t),
    y: y(m.value)
  }))
)

const pickedBox = computed(() => {
  if (props.picked == null) return null
  const i = stepAt(props.data, props.picked)
  if (i < 0) return null
  const start = props.data.from + i * props.data.step
  const left = Math.max(box.value.left, x(start))
  return { x: left - 1, width: Math.max(3, x(start + props.data.step) - left + 2) }
})

const summary = computed(() => {
  const parts = props.data.series.map((s) => {
    const values = s.points.filter((v): v is number => v != null)
    if (!values.length) return `${s.label}: no data`
    const last = chartValue(values[values.length - 1], props.data)
    const highest = chartValue(values.reduce((a, b) => Math.max(a, b)), props.data)
    return `${s.label}: last ${last}${props.suffix}, highest ${highest}${props.suffix}`
  })
  return `${props.label}. ${parts.join('; ')}. Arrow keys move${props.pickable ? ', Enter picks a step' : ''}.`
})

// ---- the pointer and the keys ---------------------------------------------------
const hover = useChartHover()
const middle = (i: number) => props.data.from + (i + 0.5) * props.data.step
const hoveredStep = () =>
  hover.value?.source === id ? stepAt(props.data, hover.value.time) : -1
const leave = () => {
  if (hover.value?.source === id) hover.value = null
}

const stepUnder = (e: MouseEvent) => {
  const left = root.value?.getBoundingClientRect().left ?? 0
  const i = stepAt(props.data, timeAt(e.clientX - left))
  return props.data.isJoined && i >= 0 ? filledStep(props.data, i) : i
}
const onMove = (e: PointerEvent) => {
  if (e.pointerType === 'touch') return
  const i = stepUnder(e)
  if (i < 0) return leave()
  hover.value = { time: middle(i), source: id, x: e.clientX, y: e.clientY }
}
const pickStep = (i: number) => {
  if (i >= 0) emit('pick', props.data.from + i * props.data.step)
}

const moveTo = (i: number, by: -1 | 1) => {
  const inside = Math.max(0, Math.min(props.data.steps - 1, i))
  const step = props.data.isJoined ? filledStep(props.data, inside, by) : inside
  if (step < 0) return
  const rect = root.value?.getBoundingClientRect()
  hover.value = {
    time: middle(step),
    source: id,
    x: (rect?.left ?? 0) + x(middle(step)),
    y: (rect?.top ?? 0) + 20
  }
}
const onKeydown = (e: KeyboardEvent) => {
  const at = hoveredStep()
  const last = props.data.steps - 1
  if (e.key === 'ArrowLeft') moveTo(at < 0 ? last : at - 1, -1)
  else if (e.key === 'ArrowRight') moveTo(at < 0 ? last : at + 1, at < 0 ? -1 : 1)
  else if (e.key === 'Home') moveTo(0, 1)
  else if (e.key === 'End') moveTo(last, -1)
  else if (e.key === 'Enter' && at >= 0) pickStep(at)
  else if (e.key === 'Escape' && at >= 0) leave()
  else return
  e.preventDefault()
  e.stopPropagation()
}
</script>

<template>
  <div
    ref="root"
    class="time-chart"
    :class="{ 'time-chart--large': large }"
    :style="{ height: `${height}px` }"
    tabindex="0"
    role="group"
    aria-roledescription="chart"
    :aria-label="summary"
    @pointermove="onMove"
    @pointerleave="leave"
    @blur="leave"
    @click="pickStep(stepUnder($event))"
    @keydown.self="onKeydown"
  >
    <svg
      class="time-chart__svg"
      :width="width"
      :height="height"
      :viewBox="`0 0 ${width} ${height}`"
    >
      <clipPath :id="`${id}-plot`">
        <rect
          :x="box.left"
          y="0"
          :width="box.right - box.left"
          :height="box.bottom + 1"
        />
      </clipPath>
      <g aria-hidden="true">
        <g
          v-for="(tick, i) in valueLabels"
          :key="tick.value"
        >
          <line
            :class="i ? 'time-chart__grid' : 'time-chart__axis'"
            :x1="box.left"
            :x2="box.right"
            :y1="y(tick.value)"
            :y2="y(tick.value)"
          />
          <text
            :x="box.left - 6"
            :y="y(tick.value) + 4"
            text-anchor="end"
          >{{ tick.text }}</text>
        </g>
        <text
          v-for="tick in timeLabels"
          :key="tick.x"
          :x="tick.x"
          :y="height - 4"
          text-anchor="middle"
        >{{ tick.text }}</text>
      </g>

      <g
        :clip-path="`url(#${id}-plot)`"
        aria-hidden="true"
      >
        <path
          v-if="band"
          class="time-chart__band"
          :d="band"
          data-test="chart-band"
        />
        <rect
          v-for="bar in bars"
          :key="bar.key"
          :x="bar.x"
          :y="bar.y"
          :width="bar.width"
          :height="bar.height"
          :fill="bar.color"
          :stroke="bar.color"
          :class="bar.partial ? 'time-chart__bar--partial' : 'time-chart__bar'"
          data-test="chart-bar"
        />
        <g
          v-for="line in lines"
          :key="line.key"
        >
          <path
            class="time-chart__line"
            :d="line.d"
            :stroke="line.color"
            data-test="chart-line"
          />
          <circle
            v-for="dot in line.dots"
            :key="dot.cx"
            :cx="dot.cx"
            :cy="dot.cy"
            r="3"
            :fill="line.color"
            data-test="chart-dot"
          />
        </g>
      </g>

      <g
        v-for="restart in restarts"
        :key="restart.t"
        aria-hidden="true"
        data-test="chart-restart"
      >
        <line
          class="time-chart__restart"
          :x1="restart.x"
          :x2="restart.x"
          :y1="box.top - 4"
          :y2="box.bottom"
        />
        <text
          v-if="restart.hasName"
          :x="restart.textX"
          :y="box.top - 6"
          :text-anchor="restart.anchor"
        >restart</text>
      </g>

      <rect
        v-if="pickedBox"
        class="time-chart__picked"
        :x="pickedBox.x"
        :width="pickedBox.width"
        :y="box.top - 4"
        :height="box.bottom - box.top + 4"
        rx="1"
        data-test="chart-picked"
      />
      <ChartCrosshair
        :data="data"
        :x="x"
        :top="box.top"
        :bottom="box.bottom"
      />

      <!-- For the pointer only: the same traces are links in the values table. -->
      <g
        v-for="marker in markers"
        :key="`${marker.id}-${marker.t}-${marker.value}`"
        class="time-chart__marker"
        aria-hidden="true"
        data-test="chart-marker"
        @click.stop="emit('marker', marker.id)"
      >
        <title>{{ marker.label }}</title>
        <circle
          :cx="marker.x"
          :cy="marker.y"
          r="9"
          fill="transparent"
        />
        <path :d="`M${marker.x},${marker.y - 5}l5,5l-5,5l-5,-5Z`" />
      </g>
    </svg>

    <ChartTooltip
      :data="data"
      :source="id"
      :suffix="suffix"
      :hint="hint"
      :anchor="root"
    />
  </div>
</template>

<style lang="scss" scoped>
@use './chart-tokens' as chart;

.time-chart {
  @include chart.tokens;
  @apply relative w-full rounded;
  cursor: crosshair;
  touch-action: pan-y;

  &:focus-visible {
    @apply outline-none ring-2 ring-blue-600 dark:ring-blue-400;
  }

  text {
    font-size: 11px;
    font-variant-numeric: tabular-nums;
    fill: var(--chart-muted);
  }
}

.time-chart__svg {
  @apply absolute inset-0 block;
}

.time-chart__grid {
  stroke: var(--chart-grid);
}

.time-chart__axis {
  stroke: var(--chart-axis);
}

.time-chart__band {
  fill: var(--chart-1);
  opacity: 0.18;
}

.time-chart__bar {
  stroke: none;
}

.time-chart__bar--partial {
  fill-opacity: 0.45;
  stroke-dasharray: 3 2;
}

.time-chart__line {
  fill: none;
  stroke-width: 1.75;
  stroke-linejoin: round;
  stroke-linecap: round;

  .time-chart--large & {
    stroke-width: 2;
  }
}

.time-chart__restart {
  stroke: var(--chart-muted);
  stroke-width: 1.5;
  stroke-dasharray: 4 3;
}

.time-chart__picked {
  fill: var(--chart-picked);
  fill-opacity: 0.12;
  stroke: var(--chart-picked);
  stroke-width: 1.5;
  pointer-events: none;
}

.time-chart__marker {
  cursor: pointer;
  fill: var(--chart-marker);
  stroke: var(--chart-surface);
  stroke-width: 1.5;
}
</style>
