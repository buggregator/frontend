<script lang="ts" setup>
import { FlameChart } from 'flame-chart-js'
import debounce from 'lodash.debounce'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { isDarkTheme, onSkinChange, paletteColor } from '@/shared/lib/skin-colors'
import { formatMs } from '../../lib/request-timeline'
import { toFlameNodes } from '../../lib/trace-graph/trace-graph'
import type { SentrySpan } from '../../types'
import TraceGraphLegend from './trace-graph-legend.vue'
import TraceTimeBreakdown from './trace-time-breakdown.vue'

// Flame graph of one trace (#6533 A, design #12459): bar = span, width = time,
// the colour says failed or the longest. A press on a bar names it under the
// chart, with the way to its row of the waterfall.

const props = defineProps<{ spans: SentrySpan[] }>()
const emit = defineEmits<{ 'show-in-waterfall': [spanId: string] }>()

const selectedId = ref<string | null>(null)
const selected = computed(() => props.spans.find((s) => s.span_id === selectedId.value) ?? null)

// Light shades: the chart has one colour for the text of all bars, dark.
const accent = () => getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#fb923c'
const nodesNow = () =>
  toFlameNodes(
    props.spans,
    { worked: paletteColor('blue-400'), failed: paletteColor('rose-400'), longest: accent() },
    (s) => `${s.description || s.op}, ${formatMs(s.duration_ms)}`
  )
const flameNodes = computed(nodesNow)
const rows = computed(() => {
  let depth = 0
  const walk = (nodes: typeof flameNodes.value, level: number) => {
    depth = Math.max(depth, level)
    nodes.forEach((n) => walk(n.children ?? [], level + 1))
  }
  walk(flameNodes.value, 1)
  return depth
})

const BLOCK_HEIGHT = 22
// Time grid on top, timeframe selector below the blocks.
const chartHeight = computed(() => Math.max(160, rows.value * (BLOCK_HEIGHT + 1) + 110))

const box = ref<HTMLElement>()
const canvas = ref<HTMLCanvasElement>()
let chart: FlameChart | null = null
let observer: ResizeObserver | null = null

const size = () => {
  const r = box.value!.getBoundingClientRect()
  return { width: Math.max(1, r.width), height: chartHeight.value }
}

// The chart zooms with every wheel; a plain one scrolls the page here, as
// everywhere. Ctrl, ⌘ or a pinch reach the chart.
const onWheel = (e: WheelEvent) => {
  if (!e.ctrlKey && !e.metaKey) e.stopPropagation()
}

const destroy = () => {
  observer?.disconnect()
  observer = null
  if (chart) {
    chart.interactionsEngine.destroy()
    chart.removeAllListeners()
  }
  chart = null
}

const render = () => {
  if (!box.value || !canvas.value) return
  destroy()
  const { width, height } = size()
  canvas.value.width = width
  canvas.value.height = height
  const dark = isDarkTheme()
  chart = new FlameChart({
    canvas: canvas.value,
    // The colours of the skin as it is now.
    data: nodesNow(),
    settings: {
      styles: {
        main: {
          blockHeight: BLOCK_HEIGHT,
          blockPaddingLeftRight: 6,
          backgroundColor: dark ? paletteColor('gray-800') : '#ffffff',
          font: '11px ui-monospace, SFMono-Regular, Menlo, monospace',
          // Bars use light service colours: dark text reads on all of them.
          fontColor: '#111827',
          headerHeight: 0
        },
        timeGridPlugin: { fontColor: paletteColor(dark ? 'gray-400' : 'gray-600') },
        timeframeSelectorPlugin: {
          backgroundColor: paletteColor(dark ? 'gray-900' : 'gray-100'),
          fontColor: paletteColor(dark ? 'gray-200' : 'gray-700'),
          graphStrokeColor: paletteColor(dark ? 'blue-400' : 'blue-500'),
          graphFillColor: paletteColor(dark ? 'blue-400' : 'blue-500', 0.15),
          bottomLineColor: paletteColor(dark ? 'gray-700' : 'gray-300'),
          knobColor: paletteColor(dark ? 'blue-400' : 'blue-500'),
          knobStrokeColor: paletteColor(dark ? 'blue-300' : 'blue-600'),
          overlayColor: dark ? 'rgba(0,0,0,0.5)' : 'rgba(0,0,0,0.2)'
        }
      },
      options: { timeUnits: 'ms' }
    }
  })
  chart.on('select', (data: unknown) => {
    const d = data as { node?: { source?: { type?: string } } } | null
    const id = d?.node?.source?.type
    selectedId.value = id ?? null
  })
  const onResize = debounce(() => {
    if (!box.value || !chart) return
    const { width, height } = size()
    chart.resize(width, height)
  }, 30)
  observer = new ResizeObserver(onResize)
  observer.observe(box.value)
}

// Browser only: the canvas is drawn after mount.
onMounted(() => nextTick(render))
watch(flameNodes, () => nextTick(render))
onSkinChange(render)
onBeforeUnmount(destroy)
</script>

<template>
  <div class="trace-flame">
    <section
      class="trace-flame__card"
      aria-label="Flame graph"
    >
      <div
        ref="box"
        class="trace-flame__canvas-box"
        @wheel.capture="onWheel"
        :style="{ height: `${chartHeight}px` }"
      >
        <canvas
          ref="canvas"
          role="img"
          :aria-label="`Flame graph of ${spans.length} spans. The list «Where the time went» opens a span with the keyboard.`"
        />
      </div>
      <p
        class="trace-flame__selected"
        aria-live="polite"
        data-test="flame-selected"
      >
        <template v-if="selected">
          <b>{{ selected.description || selected.op }}</b>
          {{ [selected.service_name, selected.op, formatMs(selected.duration_ms)].filter(Boolean).join(', ') }}
          <button
            type="button"
            class="trace-flame__link"
            @click="emit('show-in-waterfall', selected.span_id)"
          >
            Show in waterfall
          </button>
        </template>
        <template v-else>
          Press a bar to see what it is.
          <span class="trace-flame__wheel">Ctrl and the wheel zoom.</span>
        </template>
      </p>
    </section>
    <TraceGraphLegend filled />
    <TraceTimeBreakdown
      :spans="spans"
      @show-in-waterfall="emit('show-in-waterfall', $event)"
    />
  </div>
</template>

<style lang="scss" scoped>
.trace-flame {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;
}

.trace-flame__card {
  overflow: hidden;
  border: 1px solid var(--edge);
  border-radius: var(--card-r);
  background: var(--card);
}

.trace-flame__canvas-box {
  overflow: hidden;

  canvas {
    display: block;
  }
}

.trace-flame__selected {
  padding: 8px 14px;
  border-top: 1px solid var(--edge);
  color: var(--text-2);
  font-size: 12.5px;
  overflow-wrap: anywhere;

  b {
    @apply font-mono;

    margin-right: 6px;
    color: var(--text);
    font-size: 12px;
    font-weight: 600;
  }
}

// A finger has neither.
@media (hover: none) {
  .trace-flame__wheel {
    display: none;
  }
}

.trace-flame__link {
  margin-left: 6px;
  color: var(--link);
  font-weight: 500;

  &:hover {
    text-decoration: underline;
  }

  &:focus-visible {
    border-radius: 2px;
    outline: 2px solid var(--focus);
    outline-offset: 2px;
  }
}
</style>
