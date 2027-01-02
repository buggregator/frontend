<script lang="ts" setup>
import { useDebounceFn, useResizeObserver } from '@vueuse/core'
import { FlameChart } from 'flame-chart-js'
import { ref, onMounted, nextTick, onBeforeUnmount, computed, watch } from 'vue'
import { plainCountOf } from '@/shared/lib/formats/count-text'
import { isDarkTheme, onSkinChange, paletteColor } from '@/shared/lib/skin-colors'
import { type EventId, GraphTypes } from '@/shared/types'
import { AppButton, SectionCard, SegmentedControl, type SegmentedOption, StatusPanel } from '@/shared/ui'
import {
  flameChartUnits,
  formatCost,
  METRIC_LABELS,
  openingMetric,
  type ProfileMetric,
  useProfiler,
  useProfileTraits
} from '../../lib'
import type { CallStackHoverData, ProfileFlameChart, StatBoardCost } from '../../types'
import { CallStatBoard } from '../../ui/call-stat-board'
import { FunctionSearch } from '../function-search'

type Props = {
  id: EventId
}

type SandwichEntry = {
  name: string
  totalCost: Record<string, number>
  count: number
}

const { getFlameChart } = useProfiler()

const defaultPosition = { x: 0, y: 0 }

const props = defineProps<Props>()

const traits = useProfileTraits()
// #421: open on the first metric the profile measured.
const metric = ref<GraphTypes>(openingMetric(traits.value) as GraphTypes)
const canvas = ref<HTMLCanvasElement>()
const graph = ref<HTMLElement>()
let flameChartInstance: FlameChart | null = null
let flameData: ProfileFlameChart[] = []
const isFailed = ref(false)

const HINTS: Record<ProfileMetric, string> = {
  wt: 'Wall time in ms',
  cpu: 'CPU time in ms',
  mu: 'Memory usage, the axis in KB',
  pmu: 'Peak memory usage, the axis in KB'
}
// #421: only the measured metrics; one needs no switch.
const toolbar = computed<SegmentedOption<GraphTypes>[]>(() =>
  (Object.keys(METRIC_LABELS) as ProfileMetric[])
    .filter((key) => traits.value.metrics.includes(key))
    .map((key) => ({ label: METRIC_LABELS[key], value: key as GraphTypes, title: HINTS[key] }))
)

// --- Tooltip ---
const activeStatBoard = ref<CallStackHoverData>()
const activeStatBoardPosition = ref(defaultPosition)

const TOOLTIP_WIDTH = 420
const activeStatBoardStyle = computed(() => {
  const { x, y } = activeStatBoardPosition.value
  const paneWidth = graph.value?.clientWidth ?? 0
  const width = Math.min(TOOLTIP_WIDTH, paneWidth)
  return { top: `${y + 10}px`, left: `${Math.max(0, Math.min(x, paneWidth - width))}px`, width: `${width}px` }
})

// --- Search ---
function collectFunctionNames(nodes: ProfileFlameChart[]): Map<string, number> {
  const names = new Map<string, number>()

  function walk(node: ProfileFlameChart) {
    const count = names.get(node.name) || 0
    names.set(node.name, count + 1)
    for (const child of node.children || []) {
      walk(child)
    }
  }

  for (const root of nodes) {
    walk(root)
  }
  return names
}

const find = (part: string) =>
  Array.from(collectFunctionNames(flameData).entries())
    .filter(([name]) => name.toLowerCase().includes(part))
    .sort(([, a], [, b]) => b - a)
    .map(([name, count]) => ({ id: name, name, note: plainCountOf(count, 'place') }))

// --- Sandwich view ---
const sandwichOpen = ref(false)
const sandwichCallers = ref<SandwichEntry[]>([])
const sandwichCallees = ref<SandwichEntry[]>([])
const sandwichSelf = ref<SandwichEntry | null>(null)

function buildSandwich(
  nodes: ProfileFlameChart[],
  targetName: string
): { callers: SandwichEntry[]; callees: SandwichEntry[]; self: SandwichEntry } {
  const callersMap = new Map<string, { cost: Record<string, number>; count: number }>()
  const calleesMap = new Map<string, { cost: Record<string, number>; count: number }>()
  const selfCost: Record<string, number> = {}
  let selfCount = 0

  function walk(node: ProfileFlameChart, parent: ProfileFlameChart | null) {
    if (node.name === targetName) {
      selfCount++
      for (const [k, v] of Object.entries(node.cost || {})) {
        selfCost[k] = (selfCost[k] || 0) + (v as number)
      }

      if (parent) {
        const existing = callersMap.get(parent.name)
        if (existing) {
          existing.count++
          for (const [k, v] of Object.entries(parent.cost || {})) {
            existing.cost[k] = (existing.cost[k] || 0) + (v as number)
          }
        } else {
          callersMap.set(parent.name, {
            cost: { ...(parent.cost || {}) } as Record<string, number>,
            count: 1
          })
        }
      }

      for (const child of node.children || []) {
        const existing = calleesMap.get(child.name)
        if (existing) {
          existing.count++
          for (const [k, v] of Object.entries(child.cost || {})) {
            existing.cost[k] = (existing.cost[k] || 0) + (v as number)
          }
        } else {
          calleesMap.set(child.name, {
            cost: { ...(child.cost || {}) } as Record<string, number>,
            count: 1
          })
        }
      }
    }

    for (const child of node.children || []) {
      walk(child, node)
    }
  }

  for (const root of nodes) {
    walk(root, null)
  }

  const toEntries = (
    map: Map<string, { cost: Record<string, number>; count: number }>
  ): SandwichEntry[] =>
    Array.from(map.entries())
      .map(([name, { cost, count }]) => ({ name, totalCost: cost, count }))
      .sort((a, b) => (b.totalCost.wt || 0) - (a.totalCost.wt || 0))

  return {
    callers: toEntries(callersMap),
    callees: toEntries(calleesMap),
    self: { name: targetName, totalCost: selfCost, count: selfCount }
  }
}

function openSandwich(name: string) {
  const result = buildSandwich(flameData, name)
  sandwichCallers.value = result.callers
  sandwichCallees.value = result.callees
  sandwichSelf.value = result.self
  sandwichOpen.value = true
}

function closeSandwich() {
  sandwichOpen.value = false
  sandwichCallers.value = []
  sandwichCallees.value = []
  sandwichSelf.value = null
}

// --- Chart rendering ---

const destroyChart = () => {
  if (flameChartInstance) {
    flameChartInstance.interactionsEngine.destroy()
    flameChartInstance.removeAllListeners()
    flameChartInstance = null
  }
}

// The metric changed while the data loads: only the last call draws.
let renders = 0

const renderChart = async () => {
  destroyChart()
  const run = ++renders

  // Empty until the answer comes.
  const ctx = canvas.value?.getContext('2d')
  if (ctx) {
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height)
  }

  isFailed.value = false
  const data = await getFlameChart(props.id, { metric: metric.value }).catch(() => null)
  if (run !== renders) return
  isFailed.value = !data
  flameData = data ?? []
  if (!data) return
  drawChart()
}

const drawChart = () => {
  if (!graph.value || !canvas.value) {
    return
  }

  destroyChart()

  const { clientWidth: width, clientHeight: height } = graph.value

  canvas.value.width = width || 1
  canvas.value.height = height || 1

  const dark = isDarkTheme()
  flameChartInstance = new FlameChart({
    canvas: canvas.value,
    data: flameData,
    settings: {
      styles: {
        main: {
          blockHeight: 20,
          blockPaddingLeftRight: 4,
          backgroundColor: paletteColor(dark ? 'gray-800' : 'gray-50'),
          headerHeight: 0
        },
        timeGridPlugin: {
          fontColor: paletteColor(dark ? 'gray-400' : 'gray-500')
        },
        timeframeSelectorPlugin: {
          backgroundColor: paletteColor(dark ? 'gray-900' : 'gray-100'),
          fontColor: paletteColor(dark ? 'gray-200' : 'gray-700'),
          graphStrokeColor: paletteColor(dark ? 'blue-400' : 'blue-300'),
          graphFillColor: dark ? paletteColor('blue-400', 0.15) : paletteColor('blue-300', 0.25),
          bottomLineColor: paletteColor(dark ? 'gray-700' : 'gray-300'),
          knobColor: paletteColor(dark ? 'blue-400' : 'blue-500'),
          knobStrokeColor: paletteColor(dark ? 'blue-300' : 'blue-600'),
          overlayColor: dark ? 'rgba(0,0,0,0.5)' : 'rgba(0,0,0,0.2)'
        }
      },
      options: {
        // Memory bars come in KB, time bars in ms: the axis says which.
        timeUnits: flameChartUnits(metric.value),
        tooltip: (data, _, mouse) => {
          if (data === null) {
            activeStatBoard.value = undefined
          } else {
            activeStatBoard.value = {
              cost: data.data.source.cost,
              title: data.data.source.name
            }
            activeStatBoardPosition.value = {
              x: mouse?.x ? mouse.x + 20 : 0,
              y: mouse?.y ? mouse.y - 20 : 0
            }
          }
        }
      }
    }
  })

  flameChartInstance.render()

  flameChartInstance.on('select', (data: unknown) => {
    const d = data as { type?: string; node?: { source?: { name?: string } } } | null
    if (d?.node?.source?.name) {
      openSandwich(d.node.source.name)
    }
  })
}

// The window, the menu and the list of callers change its size.
useResizeObserver(
  graph,
  useDebounceFn(() => {
    if (!graph.value || !flameChartInstance) return
    const { clientWidth: width, clientHeight: height } = graph.value
    flameChartInstance.resize(width, height)
  }, 30)
)

watch(metric, () => {
  renderChart()
})
// While the data loads there is no chart yet: it will be drawn in the new colours.
onSkinChange(() => {
  if (flameChartInstance) drawChart()
})

onMounted(() => {
  nextTick(() => {
    renderChart()
  })
})

onBeforeUnmount(() => {
  renders++
  destroyChart()
  activeStatBoard.value = undefined
})
</script>

<template>
  <div class="flame">
    <div class="flame__bar">
      <SegmentedControl
        v-if="toolbar.length > 1"
        v-model="metric"
        class="flame__metrics"
        :options="toolbar"
        label="Metric"
        size="sm"
      />
      <FunctionSearch
        :find="find"
        @select="openSandwich"
      />
      <span class="flame__hint">Wheel: closer. Drag: move. Click: who calls it.</span>
    </div>

    <StatusPanel
      v-if="isFailed"
      tone="error"
      title="Could not load the flame chart"
      action-label="Try again"
      @action="renderChart"
    />
    <div
      v-show="!isFailed"
      class="flame__content"
      :class="{ 'flame__content--open': sandwichOpen }"
    >
      <div
        ref="graph"
        class="flame__pane"
      >
        <canvas
          ref="canvas"
          class="flame__canvas"
        />
        <CallStatBoard
          v-if="activeStatBoard?.cost"
          class="flame__tooltip"
          :title="activeStatBoard.title || ''"
          :cost="activeStatBoard.cost as StatBoardCost"
          :style="activeStatBoardStyle"
        />
      </div>

      <SectionCard
        v-if="sandwichOpen && sandwichSelf"
        class="flame__function"
        :title="sandwichSelf.name"
        data-test="flame-function"
      >
        <template #actions>
          <AppButton
            icon="times"
            icon-only
            label="Close"
            @click="closeSandwich"
          />
        </template>
        <p class="flame__self">
          <b>{{ formatCost(metric, sandwichSelf.totalCost[metric] || 0) }}</b>
          in {{ plainCountOf(sandwichSelf.count, 'place') }}
        </p>
        <template
          v-for="group in [
            { title: 'Called by', entries: sandwichCallers },
            { title: 'Calls', entries: sandwichCallees }
          ]"
          :key="group.title"
        >
          <template v-if="group.entries.length">
            <h4 class="flame__label">
              {{ group.title }}
            </h4>
            <button
              v-for="entry in group.entries"
              :key="entry.name"
              type="button"
              class="flame__entry"
              @click="openSandwich(entry.name)"
            >
              <span class="flame__entry-name">{{ entry.name }}</span>
              <span class="flame__entry-cost">{{ formatCost(metric, entry.totalCost[metric] || 0) }}</span>
            </button>
          </template>
        </template>
      </SectionCard>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.flame {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 10px;
  container: flame / inline-size;
}

.flame__bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.flame__hint {
  margin-left: auto;
  color: var(--text-3);
  font-size: 12.5px;
}

.flame__content {
  display: grid;
  gap: 12px;
}

.flame__pane {
  position: relative;
  min-width: 0;
  height: clamp(360px, 62vh, 760px);
  border: 1px solid var(--edge);
  border-radius: 8px;
  background: var(--card);
}

.flame__canvas {
  width: 100%;
  height: 100%;
  border-radius: 7px;
}

.flame__tooltip {
  position: absolute;
  z-index: 5;
  box-shadow: 0 8px 24px rgb(0 0 0 / 0.25);
  pointer-events: none;
}

.flame__function {
  align-self: start;
  max-height: clamp(360px, 62vh, 760px);
  overflow-y: auto;
}

.flame__self {
  color: var(--text-2);
  font-size: 12.5px;

  b {
    @apply font-mono;

    color: var(--text);
    font-weight: 600;
  }
}

.flame__label {
  margin: 10px 0 2px;
  color: var(--text-3);
  font-size: 12px;
}

.flame__entry {
  display: flex;
  justify-content: space-between;
  gap: 10px;
  width: calc(100% + 16px);
  margin: 0 -8px;
  padding: 4px 8px;
  border-radius: 5px;
  font-size: 12.5px;
  text-align: left;

  &:hover {
    background: var(--field);
  }
}

.flame__entry-name {
  min-width: 0;
  overflow-wrap: anywhere;
}

.flame__entry-cost {
  @apply font-mono;

  flex: none;
  color: var(--text-2);
  font-size: 12px;
}

@container flame (min-width: 760px) {
  .flame__content--open {
    grid-template-columns: minmax(0, 1fr) 300px;
  }
}

// More metrics than a phone has room for: they scroll.
.flame__metrics {
  max-width: 100%;
  overflow-x: auto;
}
</style>
