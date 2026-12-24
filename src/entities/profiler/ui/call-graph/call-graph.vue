<script lang="ts" setup>
import { refDebounced, useElementSize, useFullscreen, useLocalStorage } from '@vueuse/core'
import { computed, ref, watch } from 'vue'
import { type EventId, GraphTypes } from '@/shared/types'
import { AppButton, NumberField, SegmentedControl, SkeletonLoader, StatusPanel } from '@/shared/ui'
import { METRIC_LABELS, openingMetric, type ProfileMetric, useProfiler, useProfileTraits } from '../../lib'
import { callersOf, longestPath, readCallGraph } from '../../lib/call-graph'
import { formatCost } from '../../lib/metric-format'
import type { ProfilerCallGraph, StatBoardCost } from '../../types'
import { CallStatBoard } from '../call-stat-board'
import { FunctionSearch } from '../function-search'
import { RenderGraph } from '../render-graph'

type Props = {
  id: EventId
}

const props = defineProps<Props>()
const { getCallGraph } = useProfiler()
const traits = useProfileTraits()

// #421: open on the first metric the profile measured.
const opening = openingMetric(traits.value)
const metric = ref<string>(opening)
// The graph of a count is the one of the first metric with other numbers in
// it, unless the profile counts and measures nothing else.
const isCount = computed(() => metric.value === GraphTypes.CALLS)
const asked = computed(() => (isCount.value ? opening : metric.value))
const onlyCounts = opening === GraphTypes.CALLS

// Functions under this part of the whole are not drawn: %, or calls.
const least = ref<number | null>(onlyCounts ? 2 : 1)
const limit = refDebounced(least, 250)
// Remembered across profiles: a choice of how to read graphs, not of one profile
const collapseRecursion = useLocalStorage('call-graph-collapse-recursion', false)
const showsPath = useLocalStorage('call-graph-longest-path', true)

const data = ref<ProfilerCallGraph>()
const isFailed = ref(false)
const graphKey = ref(0)

// Only the newest request lands.
let requests = 0
const load = async () => {
  const run = ++requests
  isFailed.value = false
  const from = Number(limit.value) || 0
  try {
    const reply = await getCallGraph(props.id, {
      // The server draws what costs more than this…
      threshold: String(onlyCounts ? from - 1 : from),
      // …and what costs at least this, whatever the other one says.
      percentage: '1000000000',
      metric: asked.value,
      recursion: collapseRecursion.value ? 'collapsed' : 'levels'
    })
    if (run !== requests) return
    if (!Array.isArray(reply?.nodes)) throw new Error('Unexpected answer from the server')
    data.value = reply
    graphKey.value++
  } catch {
    if (run === requests) isFailed.value = true
  }
}
watch([() => props.id, asked, limit, collapseRecursion], load, { immediate: true })

const graph = computed(() => readCallGraph(data.value ?? { nodes: [], edges: [] }))
const path = computed(() => longestPath(graph.value))

// #421: only the measured metrics, the count named by what it counts.
const metrics = computed(() => {
  const { countLabel, metrics: measured } = traits.value
  const offered = new Set(data.value?.toolbar?.map((tool) => String(tool.metric)))
  const tools = (Object.keys(METRIC_LABELS) as ProfileMetric[])
    .filter((key) => offered.has(key) && measured.includes(key))
    .map((key) => ({ value: key as string, label: METRIC_LABELS[key], title: '' }))
  return onlyCounts ? [] : [...tools, { value: GraphTypes.CALLS as string, label: countLabel, title: `${countLabel} in the same graph` }]
})

// A server that can't collapse recursion doesn't tell how it shows it
const canCollapseRecursion = computed(() => data.value?.recursion !== undefined)

// Until somebody picks one: what the longest path ends in.
const picked = ref('')
const selected = computed(
  () => graph.value.nodes.find((n) => n.id === picked.value) ?? graph.value.nodes.find((n) => n.id === path.value.at(-1))
)
const callers = computed(() => (selected.value ? callersOf(graph.value, selected.value.id) : []))

const canvas = ref<InstanceType<typeof RenderGraph>>()
const show = (id: string) => {
  picked.value = id
  canvas.value?.center(id)
}
const find = (part: string) =>
  graph.value.nodes
    .filter((n) => n.name.toLowerCase().includes(part))
    .sort((a, b) => (b.cost[metric.value] || 0) - (a.cost[metric.value] || 0))
    .map((n) => ({ id: n.id, name: n.name, note: formatCost(metric.value, n.cost[metric.value] || 0) }))

const root = ref<HTMLElement>()
const { isFullscreen, isSupported, toggle } = useFullscreen(root)

// The graph needs a height in pixels: it is 0 while the tab is laid out and
// changes on resize and full screen (#391).
const pane = ref<HTMLElement>()
const { height: paneHeight } = useElementSize(pane)
const graphHeight = computed(() => Math.floor(paneHeight.value))
</script>

<template>
  <div
    ref="root"
    class="call-graph"
    :class="{ 'call-graph--full': isFullscreen }"
  >
    <div class="call-graph__bar">
      <SegmentedControl
        v-if="metrics.length > 1"
        v-model="metric"
        class="call-graph__metrics"
        :options="metrics"
        label="Metric"
        size="sm"
        test-prefix="call-graph-metric-"
      />
      <AppButton
        :pressed="showsPath"
        title="Mark the way to the function where the most is spent"
        data-test="call-graph-path"
        @click="showsPath = !showsPath"
      >
        Longest path
      </AppButton>
      <AppButton
        v-if="canCollapseRecursion"
        :pressed="collapseRecursion"
        title="Show a recursive function as one node, not a node per recursion level"
        data-test="call-graph-recursion"
        @click="collapseRecursion = !collapseRecursion"
      >
        Collapse recursion
      </AppButton>
      <label class="call-graph__least">
        Hide under
        <span class="call-graph__number"><NumberField
          v-model="least"
          :label="onlyCounts ? `Hide functions under this many ${traits.countLabel.toLowerCase()}` : 'Hide functions under this part of the whole, percent'"
          :suffix="onlyCounts ? undefined : '%'"
          size="sm"
          inputmode="decimal"
        /></span>
      </label>
      <FunctionSearch
        :find="find"
        @select="show"
      />

      <div class="call-graph__zoom">
        <AppButton
          icon="minus"
          icon-only
          label="Smaller"
          @click="canvas?.zoomOut()"
        />
        <AppButton
          icon="plus"
          icon-only
          label="Bigger"
          title="Bigger, or Ctrl and the wheel"
          @click="canvas?.zoomIn()"
        />
        <AppButton @click="canvas?.fit()">
          Fit
        </AppButton>
        <AppButton
          v-if="isSupported"
          icon="fullscreen"
          icon-only
          :label="isFullscreen ? 'Leave full screen' : 'Full screen'"
          :pressed="isFullscreen || undefined"
          @click="toggle"
        />
      </div>
    </div>

    <div
      ref="pane"
      class="call-graph__pane"
    >
      <StatusPanel
        v-if="isFailed"
        tone="error"
        title="Could not load the call graph"
        action-label="Try again"
        @action="load"
      />
      <SkeletonLoader
        v-else-if="!data"
        variant="card"
      />
      <StatusPanel
        v-else-if="!graph.nodes.length"
        title="Nothing to draw"
        text="Every function is under the limit, or the profile has no calls."
      />
      <RenderGraph
        v-else-if="graphHeight > 0"
        ref="canvas"
        :key="graphKey"
        :graph="graph"
        :metric="metric"
        :path="showsPath ? path : []"
        :selected="selected?.id ?? ''"
        :height="graphHeight"
        :wheel-zooms="isFullscreen"
        @select="picked = $event"
      />
    </div>

    <CallStatBoard
      v-if="selected && !isFailed"
      :title="selected.name"
      :cost="selected.cost as StatBoardCost"
      :share="isCount ? '' : `${Math.round(selected.percents)}%`"
      data-test="call-graph-function"
    >
      <span v-if="selected.recursive">calls itself <b>{{ selected.recursive.toLocaleString('en') }}</b> times</span>
      <span v-if="callers.length">
        called by
        <template
          v-for="(caller, i) in callers"
          :key="caller.id"
        >{{ i ? ', ' : '' }}<button
          type="button"
          class="call-graph__caller"
          :title="caller.name"
          @click="show(caller.id)"
        >{{ caller.shortName }}</button></template>
      </span>
    </CallStatBoard>
  </div>
</template>

<style lang="scss" scoped>
.call-graph {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 10px;
}

.call-graph--full {
  grid-template-rows: auto minmax(0, 1fr) auto;
  padding: 12px;
  background: var(--page);
}

.call-graph__bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.call-graph__least {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--text-2);
  font-size: 12.5px;
}

.call-graph__number {
  width: 64px;
}

.call-graph__zoom {
  display: flex;
  gap: 4px;
  margin-left: auto;
}

.call-graph__pane {
  height: clamp(360px, 62vh, 760px);
  overflow: hidden;
  border: 1px solid var(--edge);
  border-radius: 8px;
  background: var(--code-bg);
}

.call-graph--full .call-graph__pane {
  height: auto;
}

.call-graph__caller {
  color: var(--link);

  &:hover {
    text-decoration: underline;
  }
}

// More metrics than a phone has room for: they scroll.
.call-graph__metrics {
  max-width: 100%;
  overflow-x: auto;
}
</style>
