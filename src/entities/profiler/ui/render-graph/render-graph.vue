<script lang="ts" setup>
import { VueFlow, useVueFlow } from '@vue-flow/core'
import { computed, ref, useId, watch } from 'vue'
import '@vue-flow/core/dist/style.css'
import '@vue-flow/core/dist/theme-default.css'
import { NARROW } from '@/shared/lib/use-pan-zoom'
import type { CallGraph } from '../../lib/call-graph'
import { formatCost } from '../../lib/metric-format'
import { countText, useProfileTraits } from '../../lib/profile-traits'
import { mapToVueFlow, NODE_HEIGHT, NODE_WIDTH } from '../../lib/vue-flow'
import BackEdge from './back-edge.vue'
import CallGraphNodeComponent from './call-graph-node.vue'

type Props = {
  graph: CallGraph
  // What the nodes show: wt, cpu, mu, pmu, ct.
  metric: string
  // Ids of the functions to mark, from the start of the profile down.
  path: string[]
  selected: string
  height: number
  // The wheel zooms; otherwise it scrolls the page and zooms with Ctrl.
  wheelZooms?: boolean
}

const props = defineProps<Props>()
const emit = defineEmits<{ select: [id: string] }>()

// A new graph is a new component (its key), so it is laid out once.
const { nodes, edges } = mapToVueFlow(props.graph)

const flowId = `call-graph-${useId()}`
const arrow = `${flowId}-arrow`
const { zoomIn, zoomOut, fitView, setCenter, setViewport, dimensions, viewport, onMoveStart } = useVueFlow(flowId)

const onPath = computed(() => new Set(props.path))
const pathEdges = computed(() => new Set(props.path.slice(1).map((id, i) => `e-${props.path[i]}-${id}`)))
const flowEdges = computed(() => {
  const isHot = (id: string) => pathEdges.value.has(id)
  return edges
    .map((edge) => ({
      ...edge,
      class: isHot(edge.id) ? 'render-graph__call render-graph__call--hot' : 'render-graph__call',
      markerEnd: isHot(edge.id) ? `${arrow}-hot` : arrow,
      zIndex: isHot(edge.id) ? 1 : 0
    }))
})

const most = computed(() => Math.max(1, ...props.graph.nodes.map((n) => n.cost[props.metric] || 0)))
// A count has no whole: it is measured against the function called most.
const shareOf = ({ cost, percents }: CallGraph['nodes'][number]) =>
  props.metric === 'ct' ? (cost.ct || 0) / most.value : percents / 100

const traits = useProfileTraits()
const valueOf = (cost: Record<string, number>) =>
  props.metric === 'ct' ? countText(traits.value, cost.ct || 0) : formatCost(props.metric, cost[props.metric] || 0)

const MAX_FIT = { maxZoom: 1, padding: 0.08 }
const center = (id: string, zoom = 1) => {
  const node = nodes.find((n) => n.id === id)
  if (!node) return
  mode = 'moved'
  setCenter(node.position.x + NODE_WIDTH / 2, node.position.y + NODE_HEIGHT / 2, { zoom, duration: 300 })
}

// On a phone the whole of a graph is too small to read: it opens at the start of
// the longest path, at a size that can be read. «Fit» shows the whole.
const READABLE = 0.8
// What a new width does: opens it again, fits it again, or nothing once the
// person has moved it.
let mode: 'open' | 'fit' | 'moved' = 'open'
const isReady = ref(false)
const open = async () => {
  mode = 'open'
  await fitView(MAX_FIT)
  const { width } = dimensions.value
  // Moved meanwhile.
  if (mode !== 'open') return
  if (viewport.value.zoom >= READABLE || width >= NARROW) return
  const first = nodes.find((n) => n.id === props.path[0]) ?? [...nodes].sort((a, b) => a.position.y - b.position.y)[0]
  if (!first) return
  setViewport({
    zoom: READABLE,
    x: width / 2 - (first.position.x + NODE_WIDTH / 2) * READABLE,
    y: 24 - first.position.y * READABLE
  })
}

watch(
  () => dimensions.value.width,
  (width) => {
    if (!width || !isReady.value || mode === 'moved') return
    if (mode === 'open') open()
    else fitView(MAX_FIT)
  }
)
// Without an event of the browser it is one of our own moves.
onMoveStart(({ event }) => {
  if (event?.sourceEvent) mode = 'moved'
})
const moved = <T,>(move: () => T) => {
  mode = 'moved'
  return move()
}

defineExpose({
  zoomIn: () => moved(() => zoomIn({ duration: 150 })),
  zoomOut: () => moved(() => zoomOut({ duration: 150 })),
  fit: () => {
    mode = 'fit'
    return fitView({ ...MAX_FIT, duration: 200 })
  },
  center: (id: string) => center(id)
})
</script>

<template>
  <div class="render-graph">
    <svg
      class="render-graph__defs"
      aria-hidden="true"
    >
      <defs>
        <marker
          v-for="kind in ['', '-hot']"
          :id="arrow + kind"
          :key="kind"
          :class="`render-graph__arrow${kind}`"
          markerUnits="userSpaceOnUse"
          markerWidth="14"
          markerHeight="14"
          viewBox="-10 -10 20 20"
          orient="auto-start-reverse"
        >
          <path
            d="M-7-6 0 0-7 6"
            fill="none"
            stroke-width="2.5"
          />
        </marker>
      </defs>
    </svg>

    <VueFlow
      :id="flowId"
      :nodes="nodes"
      :edges="flowEdges"
      :min-zoom="0.1"
      :max-zoom="2"
      :nodes-focusable="false"
      :edges-focusable="false"
      :nodes-connectable="false"
      :delete-key-code="null"
      :zoom-on-scroll="wheelZooms"
      :prevent-scrolling="wheelZooms"
      :zoom-activation-key-code="['Control', 'Meta']"
      :style="{ height: `${height}px` }"
      @nodes-initialized="isReady = true, open()"
    >
      <template #node-callGraphNode="{ id, data }">
        <CallGraphNodeComponent
          :data="data"
          :value="valueOf(data.cost)"
          :share="shareOf(data)"
          :selected="id === selected"
          :hot="onPath.has(id)"
          @select="emit('select', id)"
          @reach="center(id, viewport.zoom)"
        />
      </template>
      <template #edge-backEdge="edgeProps">
        <BackEdge v-bind="edgeProps" />
      </template>
    </VueFlow>
  </div>
</template>

<style scoped lang="scss">
.render-graph {
  --call: var(--line-strong, rgb(var(--gray-400)));

  position: relative;
}

.render-graph__defs {
  position: absolute;
  width: 0;
  height: 0;
}

.render-graph__arrow path {
  stroke: var(--call);
}

.render-graph__arrow-hot path {
  stroke: var(--accent);
}

.render-graph :deep(.render-graph__call .vue-flow__edge-path) {
  stroke: var(--call);
  stroke-width: 1.5;
}

.render-graph :deep(.render-graph__call--hot .vue-flow__edge-path) {
  stroke: var(--accent);
  stroke-width: 2.5;
}
</style>
