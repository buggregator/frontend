<script lang="ts" setup>
import { useElementSize, useLocalStorage } from '@vueuse/core'
import { ref, computed, nextTick, watchEffect } from 'vue'
import { useFormats } from '@/shared/lib/formats'
import { type EventId, GraphTypes } from '@/shared/types'
import { IconSvg, NumberField, SearchField } from '@/shared/ui'
import { isMeasuredKey, openingMetric, signedDelta, useProfiler, useProfileTraits } from '../../lib'
import type { ProfilerCallGraph, StatBoardCost } from '../../types'
import { CallStatBoard } from '../call-stat-board'
import { RenderGraph } from '../render-graph'
import type { PathStep } from '../render-graph/render-graph.vue'

type Props = {
  id: EventId
}

const { getCallGraph } = useProfiler()
const { formatDuration, formatFileSize } = useFormats()

const props = defineProps<Props>()
const isFullscreen = ref(false)
const traits = useProfileTraits()
// #421: open on the first metric the profile measured.
const metric = ref(openingMetric(traits.value) as GraphTypes)
const threshold = ref(1)
const percent = ref(10)
// Remembered across profiles: a choice of how to read graphs, not of one profile
const collapseRecursion = useLocalStorage('call-graph-collapse-recursion', false)

const container = ref<HTMLElement>()

const serverData = ref<ProfilerCallGraph | undefined>()
const toolbar = ref<ProfilerCallGraph['toolbar']>([])

const graphKey = ref('')

// Search
const searchQuery = ref('')
const searchOpen = ref(false)
const searchBox = ref<HTMLElement>()
const searchSuggestions = ref<Array<{ id: string; name: string; percents: number }>>([])

// Sidebar
const selectedPath = ref<PathStep[]>([])
const sidebarOpen = ref(false)

// Graph ref
const graphRef = ref<InstanceType<typeof RenderGraph>>()

const setMetric = (value: string) => {
  if (Object.values(GraphTypes).includes(value as GraphTypes)) {
    metric.value = value as GraphTypes
  } else {
    metric.value = openingMetric(traits.value) as GraphTypes
  }
}

// Empty or no number counts as 0.
const setThreshold = (value: number | null) => {
  threshold.value = value || 0
}

const setMinPercent = (value: number | null) => {
  percent.value = value || 0
}

const percentRange = computed(() =>
  metric.value === GraphTypes.CALLS ? { min: 1, max: 1000, step: 10 } : { min: 0, max: 100, step: 5 }
)

// The arrow keys change a number by its step, inside its range.
const stepped = (value: number, by: number, min: number, max: number) =>
  Math.min(max, Math.max(min, Number((value + by).toFixed(1))))

const stepThreshold = (direction: 1 | -1) => {
  threshold.value = stepped(threshold.value, direction * 0.1, 0, 10)
}

const stepMinPercent = (direction: 1 | -1) => {
  const { min, max, step } = percentRange.value
  percent.value = stepped(percent.value, direction * step, min, max)
}

const toggleFullScreen = () => {
  isFullscreen.value = !isFullscreen.value
}

const toggleRecursion = () => {
  collapseRecursion.value = !collapseRecursion.value
}

// A server that can't collapse recursion doesn't tell how it shows it
const canCollapseRecursion = computed(() => serverData.value?.recursion !== undefined)

// The graph needs a pixel height. Track the container's size: it is 0 while
// the tab panel is laid out and changes on resize and fullscreen (#391).
const { height: containerHeight } = useElementSize(container)
const graphHeight = computed(() => Math.floor(containerHeight.value))

watchEffect(async () => {
  const data = await getCallGraph(props.id, {
    threshold: String(threshold.value),
    percentage: String(percent.value),
    metric: String(metric.value),
    recursion: collapseRecursion.value ? 'collapsed' : 'levels'
  })

  const { toolbar: tools } = data

  serverData.value = data
  // #421: only the measured metrics, the count named by what it counts.
  const { countLabel } = traits.value
  toolbar.value = tools
    .filter((tool) => isMeasuredKey(tool.metric, traits.value))
    .map((tool) =>
      tool.metric === GraphTypes.CALLS && countLabel !== 'Calls'
        ? { ...tool, label: countLabel }
        : tool
    )
  graphKey.value = `${metric.value}-${threshold.value}-${percent.value}-${data.recursion ?? ''}`
})

// One metric needs no switch
const metricTools = computed(() => (toolbar.value.length > 1 ? toolbar.value : []))

const percentLabel = computed(() => {
  if (metric.value !== GraphTypes.CALLS) return 'Percent'
  return `Min ${traits.value.countLabel.toLowerCase()}`
})

// --- Search ---

function onSearchInput() {
  if (graphRef.value && searchQuery.value.trim()) {
    searchSuggestions.value = graphRef.value.getSearchSuggestions(searchQuery.value)
  } else {
    searchSuggestions.value = []
  }
}

function onSearchSelect(id: string) {
  graphRef.value?.selectNode(id)
  searchSuggestions.value = []
  searchQuery.value = ''
  searchOpen.value = false
}

function onSearchSubmit() {
  if (searchSuggestions.value.length > 0) {
    onSearchSelect(searchSuggestions.value[0].id)
  } else if (searchQuery.value.trim()) {
    graphRef.value?.searchAndZoom(searchQuery.value)
    searchSuggestions.value = []
  }
}

async function toggleSearch() {
  searchOpen.value = !searchOpen.value
  if (searchOpen.value) {
    await nextTick()
    searchBox.value?.querySelector('input')?.focus()
  } else {
    searchQuery.value = ''
    searchSuggestions.value = []
  }
}

// Enter on the field's × clears it, it does not search.
function onSearchEnter(e: KeyboardEvent) {
  if (e.target instanceof HTMLInputElement) onSearchSubmit()
}

// --- Hottest path ---

function showHottestPath() {
  graphRef.value?.highlightHottestPath()
}

// --- Sidebar ---

function onPathSelected(path: PathStep[]) {
  selectedPath.value = path
  sidebarOpen.value = true
}

function onPathCleared() {
  selectedPath.value = []
  sidebarOpen.value = false
}

function closeSidebar() {
  sidebarOpen.value = false
  graphRef.value?.clearSelection()
}

function formatMetricValue(key: string, value: number): string {
  if (key === 'ct') return String(value)
  if (key === 'mu' || key === 'pmu') return formatFileSize(value, 3) || '0'
  return formatDuration(value) || '0'
}

function getStepDelta(index: number, key: string): string | null {
  if (index === 0) return null
  const current = selectedPath.value[index]?.cost?.[key] || 0
  const prev = selectedPath.value[index - 1]?.cost?.[key] || 0
  return signedDelta(current - prev, (amount) => formatMetricValue(key, amount))
}

const currentMetricKey = computed(() => {
  const map: Record<string, string> = {
    [GraphTypes.CPU]: 'cpu',
    [GraphTypes.WALL_TIME]: 'wt',
    [GraphTypes.MEMORY]: 'mu',
    [GraphTypes.MEMORY_CHANGE]: 'pmu',
    [GraphTypes.CALLS]: 'ct'
  }
  return map[metric.value] || 'wt'
})
</script>

<template>
  <div
    ref="container"
    class="call-graph"
    :class="{ 'call-graph--fullscreen': isFullscreen }"
  >
    <RenderGraph
      v-if="graphHeight > 0 && graphKey && serverData"
      ref="graphRef"
      :key="graphKey"
      class="call-graph__graph"
      :class="{ 'call-graph__graph--with-sidebar': sidebarOpen }"
      :server-data="serverData"
      :height="graphHeight"
      @path-selected="onPathSelected"
      @path-cleared="onPathCleared"
    >
      <template #default="{ data }">
        <CallStatBoard
          v-if="data.cost"
          :title="data?.title || ''"
          :cost="data.cost as StatBoardCost"
        />
      </template>
    </RenderGraph>

    <!-- Sidebar: path details -->
    <transition name="sidebar">
      <div
        v-if="sidebarOpen && selectedPath.length"
        class="call-graph__sidebar"
      >
        <div class="call-graph__sidebar-header">
          <h3 class="call-graph__sidebar-title">
            Call Path
          </h3>
          <button
            class="call-graph__sidebar-close"
            aria-label="Close"
            @click="closeSidebar"
          >
            <IconSvg
              name="times"
              size="md"
            />
          </button>
        </div>

        <div class="call-graph__sidebar-body">
          <div
            v-for="(step, idx) in selectedPath"
            :key="step.id"
            class="call-graph__path-step"
            :class="{ 'call-graph__path-step--last': idx === selectedPath.length - 1 }"
          >
            <div class="call-graph__path-connector">
              <div
                class="call-graph__path-dot"
                :class="{ 'call-graph__path-dot--hot': step.metrics.percents > 50 }"
              />
              <div
                v-if="idx < selectedPath.length - 1"
                class="call-graph__path-line"
              />
            </div>

            <div class="call-graph__path-info">
              <div class="call-graph__path-name">
                {{ step.name }}
              </div>
              <div class="call-graph__path-metrics">
                <span class="call-graph__path-percent">
                  {{ step.metrics.percents.toFixed(1) }}%
                </span>
                <span class="call-graph__path-cost">
                  {{ formatMetricValue(currentMetricKey, step.cost[currentMetricKey] || 0) }}
                </span>
                <span
                  v-if="getStepDelta(idx, currentMetricKey)"
                  class="call-graph__path-delta"
                >
                  {{ getStepDelta(idx, currentMetricKey) }}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </transition>

    <!-- Top-left toolbar: fullscreen + metrics + hottest path -->
    <div class="call-graph__toolbar">
      <button
        title="Full screen"
        @click="toggleFullScreen"
      >
        <IconSvg
          name="fullscreen"
          class="call-graph__toolbar-icon"
        />
      </button>

      <button
        v-for="tool in metricTools"
        :key="tool.metric"
        class="call-graph__toolbar-action"
        :class="{
          'call-graph__toolbar-action--active': metric === tool.metric
        }"
        :title="tool.description"
        @click="setMetric(tool.metric)"
      >
        {{ tool.label }}
      </button>

      <span
        v-if="metricTools.length"
        class="call-graph__toolbar-separator"
      />

      <button
        class="call-graph__toolbar-btn call-graph__toolbar-btn--hot"
        title="Highlight the most expensive call path"
        @click="showHottestPath"
      >
        <IconSvg
          name="bolt"
          class="call-graph__toolbar-icon call-graph__toolbar-icon--hot"
        />
        Hottest path
      </button>

      <button
        class="call-graph__toolbar-btn"
        title="Search function"
        @click="toggleSearch"
      >
        Search
      </button>

      <button
        v-if="canCollapseRecursion"
        class="call-graph__toolbar-btn call-graph__toolbar-btn--recursion"
        :class="{ 'call-graph__toolbar-btn--active': collapseRecursion }"
        :aria-pressed="collapseRecursion"
        title="Show a recursive function as one node calling itself, not a node per recursion level"
        @click="toggleRecursion"
      >
        Collapse recursion
      </button>
    </div>

    <!-- Search dropdown -->
    <div
      v-if="searchOpen"
      ref="searchBox"
      class="call-graph__search"
    >
      <SearchField
        v-model="searchQuery"
        class="call-graph__search-field"
        :shortcut="false"
        placeholder="Search function name..."
        label="Search function name"
        @update:model-value="onSearchInput"
        @keydown.enter="onSearchEnter"
        @keydown.escape="toggleSearch"
      />
      <div
        v-if="searchSuggestions.length"
        class="call-graph__search-results"
      >
        <button
          v-for="item in searchSuggestions"
          :key="item.id"
          class="call-graph__search-item"
          @click="onSearchSelect(item.id)"
        >
          <span class="call-graph__search-item-name">{{ item.name }}</span>
          <span class="call-graph__search-item-pct">{{ item.percents.toFixed(1) }}%</span>
        </button>
      </div>
    </div>

    <!-- Top-right toolbar: threshold + percent -->
    <div class="call-graph__toolbar call-graph__toolbar--right">
      <label
        v-if="metric !== GraphTypes.CALLS"
        class="call-graph__toolbar-input-wr"
      >
        Threshold
        <span class="call-graph__toolbar-number">
          <NumberField
            :model-value="threshold"
            label="Threshold"
            size="sm"
            inputmode="decimal"
            @update:model-value="setThreshold"
            @keydown.up.prevent="stepThreshold(1)"
            @keydown.down.prevent="stepThreshold(-1)"
          />
        </span>
      </label>

      <label class="call-graph__toolbar-input-wr">
        {{ percentLabel }}
        <span class="call-graph__toolbar-number">
          <NumberField
            :model-value="percent"
            :label="percentLabel"
            size="sm"
            @update:model-value="setMinPercent"
            @keydown.up.prevent="stepMinPercent(1)"
            @keydown.down.prevent="stepMinPercent(-1)"
          />
        </span>
      </label>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.call-graph {
  @apply relative flex h-full bg-gray-50 dark:bg-gray-900 overflow-hidden;
}

.call-graph__graph {
  @apply w-full h-full flex transition-all duration-300;
}

.call-graph__graph--with-sidebar {
  @apply mr-[320px];
}

.call-graph--fullscreen {
  @apply rounded-none mt-0 top-0 left-0 fixed w-full h-full bg-gray-800 z-modal;
}

.call-graph__toolbar {
  @apply absolute top-3 left-3 flex items-center backdrop-blur-sm bg-white/80 dark:bg-gray-800/80 p-2 rounded-md gap-x-3 shadow-md border border-gray-200/50 dark:border-gray-600/50 z-10;
}

.call-graph__toolbar--right {
  @apply right-3 left-auto py-1;
}

.call-graph__toolbar-icon {
  @apply w-4 h-4 fill-blue-500;
}

.call-graph__toolbar-icon--hot {
  @apply fill-orange-500;
}

.call-graph__toolbar-action {
  @apply text-xs uppercase text-gray-600 dark:text-gray-300;
}

.call-graph__toolbar-action--active {
  @apply font-bold;
}

.call-graph__toolbar-separator {
  @apply w-px h-5 bg-gray-400;
}

.call-graph__toolbar-btn {
  @apply text-xs uppercase text-gray-600 dark:text-gray-300 flex items-center gap-1 px-2 py-1 rounded hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors;
}

.call-graph__toolbar-btn--hot {
  @apply text-orange-600 dark:text-orange-400 font-semibold;
}

.call-graph__toolbar-btn--active {
  @apply bg-gray-200 dark:bg-gray-700 font-semibold text-blue-600 dark:text-blue-400;
}

.call-graph__toolbar-input-wr {
  @apply flex items-center gap-1 text-xs uppercase text-gray-600 dark:text-gray-300;
}

.call-graph__toolbar-number {
  @apply w-14 max-sm:w-20;
}

/* Search */
.call-graph__search {
  @apply absolute top-14 left-3 z-20 grid w-80;
}

.call-graph__search-field {
  @apply shadow-lg;
}

.call-graph__search-results {
  @apply mt-1 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded shadow-lg max-h-60 overflow-y-auto;
}

.call-graph__search-item {
  @apply flex justify-between items-center w-full px-3 py-2 text-xs text-left hover:bg-blue-50 dark:hover:bg-gray-600 transition-colors;
}

.call-graph__search-item-name {
  @apply text-gray-800 dark:text-gray-200 truncate mr-2;
}

.call-graph__search-item-pct {
  @apply text-gray-500 dark:text-gray-400 font-mono whitespace-nowrap;
}

/* Sidebar */
.call-graph__sidebar {
  @apply absolute top-0 right-0 w-[320px] h-full bg-white dark:bg-gray-900 border-l border-gray-200 dark:border-gray-700 shadow-xl z-20 flex flex-col;
}

.call-graph__sidebar-header {
  @apply flex items-center justify-between px-4 py-3 border-b border-gray-200 dark:border-gray-700;
}

.call-graph__sidebar-title {
  @apply text-sm font-bold text-gray-800 dark:text-gray-200 uppercase tracking-wide;
}

.call-graph__sidebar-close {
  @apply text-xl text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 leading-none px-1;
}

.call-graph__sidebar-body {
  @apply flex-1 overflow-y-auto px-4 py-3;
}

.call-graph__path-step {
  @apply flex gap-3 pb-1;
}

.call-graph__path-connector {
  @apply flex flex-col items-center flex-shrink-0 w-4;
}

.call-graph__path-dot {
  @apply w-3 h-3 rounded-full bg-gray-400 border-2 border-gray-300 dark:border-gray-600 flex-shrink-0;
}

.call-graph__path-dot--hot {
  @apply bg-red-500 border-red-300;
}

.call-graph__path-line {
  @apply w-0.5 flex-1 bg-gray-300 dark:bg-gray-600 min-h-[20px];
}

.call-graph__path-info {
  @apply flex-1 pb-4 min-w-0;
}

.call-graph__path-name {
  @apply text-xs font-medium text-gray-800 dark:text-gray-200 break-words leading-tight;
}

.call-graph__path-metrics {
  @apply flex items-center gap-2 mt-1 flex-wrap;
}

.call-graph__path-percent {
  @apply text-[11px] font-bold text-gray-600 dark:text-gray-400;
}

.call-graph__path-cost {
  @apply text-[11px] font-mono text-gray-500 dark:text-gray-400;
}

.call-graph__path-delta {
  @apply text-[10px] font-mono text-red-500 dark:text-red-400;
}

/* Transitions */
.sidebar-enter-active,
.sidebar-leave-active {
  transition:
    transform 0.25s ease,
    opacity 0.25s ease;
}

.sidebar-enter-from,
.sidebar-leave-to {
  transform: translateX(100%);
  opacity: 0;
}
</style>
