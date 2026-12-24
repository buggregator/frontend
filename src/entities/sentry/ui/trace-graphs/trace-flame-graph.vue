<script lang="ts" setup>
import { FlameChart } from 'flame-chart-js'
import debounce from 'lodash.debounce'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { isDarkTheme, onSkinChange, paletteColor } from '@/shared/lib/skin-colors'
import { serviceColors, toFlameNodes } from '../../lib/trace-graph/trace-graph'
import type { SentrySpan } from '../../types'
import TraceGraphLegend from './trace-graph-legend.vue'
import TraceTimeBreakdown from './trace-time-breakdown.vue'

// Flame graph of one trace (#6533 A): bar = span, width = time, colour = service,
// red badge = error. The side panel says where the time went.

type Props = {
  spans: SentrySpan[]
  selectedSpanId?: string | null
}

const props = defineProps<Props>()
const emit = defineEmits<{
  (e: 'select', spanId: string): void
  (e: 'show-in-waterfall', spanId: string): void
}>()

const colors = computed(() => serviceColors(props.spans))
const flameNodes = computed(() => toFlameNodes(props.spans, colors.value))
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

// Fills the box under the tabs (#6533 «fullheight»); taller content scrolls.
const size = () => {
  const r = box.value!.getBoundingClientRect()
  return { width: Math.max(1, r.width), height: Math.max(chartHeight.value, Math.floor(r.height)) }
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
    data: flameNodes.value,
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
    if (id) emit('select', id)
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
      class="trace-flame__chart-card"
      aria-label="Flame graph"
    >
      <header class="trace-flame__head">
        <span class="trace-flame__title">Flame graph</span>
        <span class="trace-flame__hint">width = time · colour = service · red mark = error</span>
      </header>
      <div
        ref="box"
        class="trace-flame__canvas-box"
        :style="{ minHeight: `${chartHeight}px` }"
      >
        <canvas
          ref="canvas"
          role="img"
          :aria-label="`Flame graph of ${spans.length} spans. Use the list «Where the time went» to pick a span with the keyboard.`"
        />
      </div>
      <TraceGraphLegend
        :spans="spans"
        :colors="colors"
      />
    </section>

    <TraceTimeBreakdown
      class="trace-flame__side"
      :spans="spans"
      :colors="colors"
      :selected-span-id="selectedSpanId"
      @select="emit('select', $event)"
      @show-in-waterfall="emit('show-in-waterfall', $event)"
    />
  </div>
</template>

<style lang="scss" scoped>
.trace-flame {
  @apply flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_18rem] overflow-auto lg:overflow-hidden;
}

.trace-flame__chart-card {
  @apply min-w-0 flex flex-col lg:overflow-auto;
  @apply bg-white dark:bg-gray-800;
}

.trace-flame__side {
  @apply border-t lg:border-t-0 lg:border-l border-gray-200 dark:border-gray-700 lg:overflow-auto;
}

.trace-flame__head {
  @apply flex flex-wrap items-baseline gap-2 px-3 py-2 border-b border-gray-200 dark:border-gray-700;
}

.trace-flame__title {
  @apply text-xs font-semibold text-gray-900 dark:text-gray-100;
}

.trace-flame__hint {
  @apply text-2xs text-gray-600 dark:text-gray-400;
}

.trace-flame__canvas-box {
  @apply w-full flex-1 overflow-hidden;

  canvas {
    @apply block;
  }
}
</style>
