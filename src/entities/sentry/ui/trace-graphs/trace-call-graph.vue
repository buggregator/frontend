<script lang="ts" setup>
import { computed, useId } from 'vue'
import { plainCountOf } from '@/shared/lib/formats/count-text'
import { formatMs, NODE_H, NODE_W } from '../../lib/service-map/service-map-model'
import { buildTraceCalls, type CallEdge, type CallNode } from '../../lib/trace-graph/trace-calls'
import type { SentrySpan } from '../../types'
import TraceGraphLegend from './trace-graph-legend.vue'
import TraceTimeBreakdown from './trace-time-breakdown.vue'

// Who called whom in one trace (design #12459): a box per service. A press on
// a box opens its span in the waterfall, where every span is.

const props = defineProps<{ spans: SentrySpan[] }>()
const emit = defineEmits<{ 'show-in-waterfall': [spanId: string] }>()

const uid = useId()
const graph = computed(() => buildTraceCalls(props.spans))
const hasExternal = computed(() => graph.value.nodes.some((n) => n.external))

const factsOf = (n: CallNode) =>
  [
    formatMs(n.ms),
    n.calls > 1 && `${n.calls} calls`,
    n.queries > 0 && plainCountOf(n.queries, 'query', 'queries')
  ]
    .filter(Boolean)
    .join(', ')
const labelOf = (n: CallNode) =>
  `${n.label}, ${factsOf(n)}${n.failed ? ', failed' : ''}${n.longest ? ', took the most time' : ''}. Show in waterfall`
const timeOf = (e: CallEdge) => (e.count > 1 ? `×${e.count}, ${formatMs(e.ms)}` : formatMs(e.ms))
const box = (n: CallNode) => ({
  left: `${n.x}px`,
  top: `${n.y}px`,
  width: `${NODE_W}px`,
  height: `${NODE_H}px`
})
</script>

<template>
  <div class="trace-calls">
    <section
      class="trace-calls__card"
      aria-label="Services"
    >
      <div
        class="trace-calls__stage"
        :style="{ width: `${graph.width}px`, height: `${graph.height}px` }"
      >
        <svg
          class="trace-calls__svg"
          :width="graph.width"
          :height="graph.height"
          aria-hidden="true"
        >
          <defs>
            <marker
              v-for="m in ['edge', 'err']"
              :id="`calls-${uid}-${m}`"
              :key="m"
              viewBox="0 0 10 12"
              markerWidth="10"
              markerHeight="12"
              markerUnits="userSpaceOnUse"
              orient="auto"
              refX="8"
              refY="6"
            ><path
              d="M2 1 8 6 2 11"
              class="trace-calls__line"
              :class="{ 'trace-calls__line--err': m === 'err' }"
            /></marker>
          </defs>
          <path
            v-for="e in graph.edges"
            :key="e.id"
            :d="e.d"
            class="trace-calls__line"
            :class="{ 'trace-calls__line--err': e.isErr }"
            :marker-end="`url(#calls-${uid}-${e.isErr ? 'err' : 'edge'})`"
            data-test="call-edge"
          />
        </svg>
        <span
          v-for="e in graph.edges"
          :key="`t-${e.id}`"
          class="trace-calls__time"
          :class="{ 'trace-calls__time--err': e.isErr }"
          :style="{ left: `${e.label.x}px`, top: `${e.label.y}px` }"
        >{{ timeOf(e) }}<span
          v-if="e.count > 1 && e.errors"
          class="trace-calls__failed"
        >{{ e.errors }} failed</span></span>
        <button
          v-for="n in graph.nodes"
          :key="n.id"
          type="button"
          class="trace-calls__node"
          :class="{
            'trace-calls__node--external': n.external,
            'trace-calls__node--longest': n.longest,
            'trace-calls__node--err': n.failed
          }"
          :style="box(n)"
          :title="`${n.label}, ${factsOf(n)}`"
          :aria-label="labelOf(n)"
          data-test="call-node"
          @click="emit('show-in-waterfall', n.spanId)"
        >
          <span class="trace-calls__name">{{ n.label }}</span>
          <span class="trace-calls__facts">{{ factsOf(n) }}</span>
        </button>
      </div>
    </section>
    <TraceGraphLegend :external="hasExternal" />
    <TraceTimeBreakdown
      :spans="spans"
      @show-in-waterfall="emit('show-in-waterfall', $event)"
    />
  </div>
</template>

<style lang="scss" scoped>
.trace-calls {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;
}

.trace-calls__card {
  max-height: 70vh;
  overflow: auto;
  border: 1px solid var(--edge);
  border-radius: var(--card-r);
  background: var(--card);
}

.trace-calls__stage {
  position: relative;
}

.trace-calls__svg {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

.trace-calls__line {
  fill: none;
  stroke: rgb(var(--gray-500));
  stroke-width: 2;
}

.trace-calls__line--err {
  stroke: var(--err);
}

.trace-calls__time {
  @apply font-mono;

  position: absolute;
  padding: 0 5px;
  background: var(--card);
  color: var(--text-2);
  font-size: 11.5px;
  line-height: 18px;
  white-space: nowrap;
  transform: translate(-50%, -50%);
}

// Under the time: beside it there is no room between two boxes.
.trace-calls__failed {
  display: block;
  line-height: 13px;
  text-align: center;
}

.trace-calls__time--err {
  color: var(--err);
}

.trace-calls__node {
  position: absolute;
  display: grid;
  align-content: center;
  padding: 0 12px;
  border: 1.25px solid rgb(var(--gray-500));
  border-radius: 8px;
  background: var(--field);
  font-size: 13px;
  line-height: 1.5;
  text-align: left;

  &:hover {
    background: var(--field-hover);
  }

  &:focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: 2px;
  }
}

.trace-calls__node--external {
  border-style: dashed;
}

.trace-calls__node--longest {
  border-color: var(--accent);
  background: var(--look);

  &:hover {
    background: var(--look);
  }
}

.trace-calls__node--err {
  border-color: var(--err);
}

.trace-calls__name,
.trace-calls__facts {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.trace-calls__name {
  font-weight: 600;
}

.trace-calls__facts {
  color: var(--text-2);
  font-size: 12px;
}
</style>
