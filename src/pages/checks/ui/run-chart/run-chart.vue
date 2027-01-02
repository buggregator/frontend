<script lang="ts" setup>
import { useElementSize } from '@vueuse/core'
import { computed, ref } from 'vue'
import { countOf } from '@/shared/lib/formats/count-text'
import { badName, barTicks, capital, longResult, numberOf, numberText, runBars, runTone, unitOf, whenText } from '../../lib'
import type { Run } from '../../types'

// One number over the runs, a bar a run, in their order. A click or the arrow
// keys pick a run. A run far over the others is cut and says its number.
type Props = {
  // Oldest first.
  runs: Run[]
  // Which number.
  name: string
  title: string
  // The event of the run that is picked, or the last one.
  picked: string
  now: Date
}
const props = defineProps<Props>()
const emit = defineEmits<{ pick: [event: string] }>()

const HEIGHT = 132
const BOTTOM = 18
const CUT_ROOM = 24

const root = ref<HTMLElement | null>(null)
const { width: measured } = useElementSize(root)
const width = computed(() => measured.value || 300)

const values = computed(() => props.runs.map((run) => numberOf(run, props.name) ?? null))
const known = computed(() => values.value.filter((v): v is number => v !== null))
const isWhole = computed(() => !unitOf(props.name) && known.value.every(Number.isInteger))
const ticks = computed(() => barTicks(known.value, isWhole.value))
const top = computed(() => ticks.value[ticks.value.length - 1])
const hasCut = computed(() => known.value.some((v) => v > top.value))
const labels = computed(() => ticks.value.map((value) => ({ value, text: numberText(props.name, value) })))
const box = computed(() => {
  const longest = Math.max(...labels.value.map((l) => l.text.length))
  const left = Math.max(30, Math.ceil(longest * 6.4) + 10)
  return { left, right: Math.max(left + 1, width.value - 2), top: hasCut.value ? 20 : 8, bottom: HEIGHT - BOTTOM }
})
const y = (v: number) => box.value.bottom - (top.value ? v / top.value : 0) * (box.value.bottom - box.value.top)

const isBad = computed(() => props.runs.some((run) => badName(run) === props.name))
const bars = computed(() => {
  let named = -Infinity
  return runBars(values.value, top.value, box.value).map((bar, i) => {
    if (!bar) return null
    const tone = !isBad.value ? 'plain' : values.value[i] ? 'bad' : runTone(props.runs[i])
    const middle = bar.x + bar.width / 2
    const isNamed = bar.isCut && middle - named >= CUT_ROOM
    if (isNamed) named = middle
    return { ...bar, middle, tone, isNamed, key: props.runs[i].event }
  })
})
const pickedAt = computed(() => props.runs.findIndex((run) => run.event === props.picked))
const pickedSlot = computed(() => {
  const step = (box.value.right - box.value.left) / Math.max(1, props.runs.length)
  return pickedAt.value < 0 ? null : { x: box.value.left + pickedAt.value * step, width: Math.max(4, step) }
})

const wordsOf = (run: Run) =>
  `${capital(whenText(run.at, props.now))}, ${longResult(run)}${props.name === badName(run) ? '' : `, ${numberText(props.name, numberOf(run, props.name))}`}`
const label = computed(() => {
  const run = props.runs[pickedAt.value]
  return `${props.title}, ${countOf(props.runs.length, 'run')}.${run ? ` Picked: ${wordsOf(run)}.` : ''} Arrow keys pick another run.`
})

// ---- the pointer and the keys ----------------------------------------------
const hover = ref<{ i: number; x: number; y: number } | null>(null)
const hovered = computed(() => (hover.value ? props.runs[hover.value.i] : undefined))
const TIP_WIDTH = 230
const tipPlace = computed(() => {
  if (!hover.value) return {}
  const { x, y: top_ } = hover.value
  const left = x + 14 + TIP_WIDTH > window.innerWidth ? x - 14 - TIP_WIDTH : x + 14
  return { left: `${Math.max(8, left)}px`, top: `${Math.min(top_ + 12, window.innerHeight - 90)}px` }
})
const runAt = (e: MouseEvent) => {
  const at = e.clientX - (root.value?.getBoundingClientRect().left ?? 0)
  const { left, right } = box.value
  const i = Math.floor(((at - left) / (right - left)) * props.runs.length)
  return i >= 0 && i < props.runs.length ? i : -1
}
const onMove = (e: PointerEvent) => {
  const i = e.pointerType === 'touch' ? -1 : runAt(e)
  hover.value = i < 0 ? null : { i, x: e.clientX, y: e.clientY }
}
const pick = (i: number) => {
  const run = props.runs[Math.max(0, Math.min(props.runs.length - 1, i))]
  if (run) emit('pick', run.event)
}
const onClick = (e: MouseEvent) => {
  const i = runAt(e)
  if (i >= 0) pick(i)
}
const onKeydown = (e: KeyboardEvent) => {
  const to = { ArrowLeft: pickedAt.value - 1, ArrowRight: pickedAt.value + 1, Home: 0, End: props.runs.length - 1 }[e.key]
  if (to === undefined || e.ctrlKey || e.metaKey || e.altKey) return
  e.preventDefault()
  e.stopPropagation()
  hover.value = null
  pick(to)
}
</script>

<template>
  <div
    ref="root"
    class="run-chart"
    :style="{ height: `${HEIGHT}px` }"
    tabindex="0"
    role="group"
    aria-roledescription="chart"
    :aria-label="label"
    :data-test="`run-chart-${name}`"
    @pointermove="onMove"
    @pointerleave="hover = null"
    @click="onClick"
    @keydown="onKeydown"
  >
    <svg
      class="run-chart__svg"
      :width="width"
      :height="HEIGHT"
      aria-hidden="true"
    >
      <g
        v-for="(tick, i) in labels"
        :key="tick.value"
      >
        <line
          :class="i ? 'run-chart__grid' : 'run-chart__axis'"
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
      <rect
        v-if="pickedSlot"
        class="run-chart__picked"
        :x="pickedSlot.x"
        :width="pickedSlot.width"
        :y="box.top - 5"
        :height="box.bottom - box.top + 6"
        rx="2"
        data-test="run-chart-picked"
      />
      <template
        v-for="bar in bars"
        :key="bar?.key"
      >
        <g v-if="bar">
          <rect
            :class="`run-chart__bar--${bar.tone}`"
            :x="bar.x"
            :y="bar.y"
            :width="bar.width"
            :height="bar.height"
            :rx="Math.min(2, bar.width / 2)"
            data-test="run-bar"
          />
          <path
            v-if="bar.isCut"
            class="run-chart__cut"
            :d="`M${bar.x - 1},${bar.y + 9}L${bar.x + bar.width + 1},${bar.y + 5}`"
            data-test="run-bar-cut"
          />
          <text
            v-if="bar.isNamed"
            :x="Math.min(bar.middle, box.right - 12)"
            :y="box.top - 8"
            text-anchor="middle"
          >{{ numberText(name, numberOf(runs[bars.indexOf(bar)], name)) }}</text>
        </g>
      </template>
      <text
        :x="box.left"
        :y="HEIGHT - 3"
      >{{ whenText(runs[0].at, now) }}</text>
      <text
        :x="box.right"
        :y="HEIGHT - 3"
        text-anchor="end"
      >{{ whenText(runs[runs.length - 1].at, now) }}</text>
    </svg>

    <Teleport to="body">
      <div
        v-if="hovered"
        class="run-chart__tip"
        :style="tipPlace"
        data-test="run-chart-tip"
      >
        <b>{{ longResult(hovered) }}</b>
        <span>{{ capital(whenText(hovered.at, now)) }}<template v-if="name !== badName(hovered)">, {{ numberText(name, numberOf(hovered, name)) }}</template></span>
        <span>Click to pick this run</span>
      </div>
    </Teleport>
  </div>
</template>

<style lang="scss" scoped>
@use 'src/shared/ui/time-chart/chart-tokens' as chart;

.run-chart {
  @include chart.tokens;

  position: relative;
  width: 100%;
  border-radius: 4px;
  cursor: pointer;
  touch-action: pan-y;

  &:focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: 2px;
  }

  text {
    font-size: 11px;
    font-variant-numeric: tabular-nums;
    fill: var(--chart-muted);
  }
}

.run-chart__svg {
  position: absolute;
  inset: 0;
  display: block;
}

.run-chart__grid {
  stroke: var(--chart-grid);
}

.run-chart__axis {
  stroke: var(--chart-axis);
}

.run-chart__bar--bad {
  fill: var(--chart-error);
}

.run-chart__bar--ok {
  fill: var(--ok);
}

.run-chart__bar--warn {
  fill: var(--warn);
}

.run-chart__bar--none {
  fill: var(--chart-other);
}

.run-chart__bar--plain {
  fill: var(--chart-1);
}

// The bar goes on over the edge: a gap in it.
.run-chart__cut {
  stroke: var(--card);
  stroke-width: 3;
}

.run-chart__picked {
  fill: var(--chart-picked);
  fill-opacity: 0.12;
  stroke: var(--chart-picked);
  stroke-width: 1.5;
}

.run-chart__tip {
  position: fixed;
  z-index: var(--z-popover);
  display: grid;
  max-width: 230px;
  padding: 7px 10px;
  border: 1px solid var(--pop-line);
  border-radius: 6px;
  background: var(--pop);
  color: var(--text);
  font-size: 12px;
  line-height: 1.5;
  overflow-wrap: anywhere;
  pointer-events: none;

  span {
    color: var(--text-2);
  }
}
</style>
