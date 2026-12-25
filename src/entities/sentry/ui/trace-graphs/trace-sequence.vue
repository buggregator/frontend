<script lang="ts" setup>
import { computed, ref, useId, watch } from 'vue'
import { describeLoadError } from '@/shared/lib/io'
import { usePanZoom } from '@/shared/lib/use-pan-zoom'
import { AppButton } from '@/shared/ui'
import { useSentryRequests } from '../../lib'
import { layoutSequence } from '../../lib/trace-graph/sequence-layout'
import type { SentrySequence } from '../../types'

// A trace's calls as a sequence diagram (trace page «Sequence» tab, #6533, #6531): lifelines in
// call order, a call is a solid line with a filled arrowhead, a reply a dashed
// line with an open chevron, failed ones red with their status.

const props = defineProps<{ traceId: string }>()

const { getTraceSequence } = useSentryRequests()
const sequence = ref<SentrySequence | null>(null)
const loading = ref(false)
const error = ref<string | null>(null)

const load = async () => {
  loading.value = true
  error.value = null
  try {
    sequence.value = await getTraceSequence(props.traceId)
  } catch (e) {
    sequence.value = null
    error.value = describeLoadError(e)
  } finally {
    loading.value = false
  }
}
watch(() => props.traceId, load, { immediate: true })

// The diagram has its own width (a lane every LANE px), the view zooms and pans
// over it like the Call graph and fits it on open (seq-zoom, #6533).
const MIN_WIDTH = 640
const LANE = 240
const SIDE = 90
const diagramWidth = computed(() => {
  if (!sequence.value) return MIN_WIDTH
  const lanes = new Set(sequence.value.services)
  for (const c of sequence.value.calls) lanes.add(c.from).add(c.to)
  return Math.max(MIN_WIDTH, SIDE * 2 + (lanes.size - 1) * LANE)
})
// A huge trace stays drawable: the first MAX_CALLS calls, with a line saying so.
const MAX_CALLS = 300
const shown = computed(() =>
  sequence.value && sequence.value.calls.length > MAX_CALLS
    ? { ...sequence.value, calls: sequence.value.calls.slice(0, MAX_CALLS) }
    : sequence.value
)
const hiddenCalls = computed(() => (sequence.value?.calls.length ?? 0) - (shown.value?.calls.length ?? 0))
const layout = computed(() =>
  shown.value ? layoutSequence(shown.value, { width: diagramWidth.value, side: SIDE }) : null
)
const box = ref<HTMLElement>()
const contentSize = computed(() =>
  layout.value?.arrows.length ? { width: diagramWidth.value, height: layout.value.height + 8 } : null
)
// As tall as the calls, at most most of the window: then it pans.
const canvasHeight = computed(() => `min(70vh, ${Math.max(220, contentSize.value?.height ?? 0)}px)`)
// A phone opens at the first call, at a size that can be read.
const opening = () => {
  const first = layout.value?.arrows[0]
  return first ? { k: 0.85, x: Math.min(first.fromX, first.toX) - 70, y: 0 } : null
}
const { transform, percent, dragging, zoomIn, zoomOut, fit: fitView, onKeydown } =
  usePanZoom(box, contentSize, undefined, opening)

const uid = useId()
const mk = { call: `seq-${uid}-call`, err: `seq-${uid}-err`, reply: `seq-${uid}-reply`, replyErr: `seq-${uid}-reply-err` }
// A label stays between its two lifelines: ~6.6 px per monospace character at 11 px.
const fit = (text: string, px: number) => {
  const max = Math.max(4, Math.floor(px / 6.6))
  return text.length > max ? `${text.slice(0, max - 1)}…` : text
}
// The line stops short of the lifeline so the arrowhead tip touches it.
const tip = (fromX: number, toX: number) => toX + (toX > fromX ? -7 : 7)
// A call inside one service (from === to): a loop out to the right and back.
const selfLoop = (x: number, y: number) => `M ${x} ${y - 6} h 36 v 12 h -29`
</script>

<template>
  <section
    class="trace-seq"
    aria-label="Sequence of calls"
    data-test="trace-sequence"
  >
    <p
      v-if="hiddenCalls > 0"
      class="trace-seq__capped"
      data-test="seq-capped"
    >
      Showing the first {{ MAX_CALLS }} of {{ sequence?.calls.length }} calls
    </p>

    <div
      ref="box"
      class="trace-seq__canvas"
      :style="{ height: canvasHeight }"
      :class="{ 'is-dragging': dragging }"
      :tabindex="contentSize ? 0 : undefined"
      :aria-label="contentSize ? 'Sequence diagram: drag or arrow keys to move, Ctrl and the wheel or + and − to zoom, 0 to fit' : undefined"
      data-test="seq-canvas"
      @keydown="onKeydown"
    >
      <div
        v-if="contentSize"
        class="trace-seq__zoom"
        role="toolbar"
        aria-label="Zoom"
      >
        <AppButton
          icon="minus"
          icon-only
          label="Zoom out"
          title="Zoom out (−)"
          data-test="seq-zoom-out"
          @click="zoomOut"
        />
        <span
          class="trace-seq__zoom-value"
          data-test="seq-zoom-value"
        >{{ percent }}%</span>
        <AppButton
          icon="plus"
          icon-only
          label="Zoom in"
          title="Zoom in (+)"
          data-test="seq-zoom-in"
          @click="zoomIn"
        />
        <AppButton
          variant="quiet"
          title="Fit to view (0)"
          data-test="seq-zoom-fit"
          @click="fitView"
        >
          Fit
        </AppButton>
      </div>
      <p
        v-if="loading && !layout"
        class="trace-seq__state"
      >
        Loading calls…
      </p>
      <p
        v-else-if="error"
        class="trace-seq__state"
      >
        Could not load the calls: {{ error }}
        <button
          type="button"
          class="trace-seq__link"
          @click="load"
        >
          Try again
        </button>
      </p>
      <p
        v-else-if="layout && !layout.arrows.length"
        class="trace-seq__state"
      >
        <template v-if="(sequence?.services.length ?? 0) > 1">
          No outgoing calls were recorded. «Call graph» shows how the {{ sequence?.services.length }} services are tied.
        </template>
        <template v-else>
          This trace made no calls to other services.
        </template>
      </p>
      <svg
        v-else-if="layout"
        class="trace-seq__svg"
        role="img"
        :aria-label="`Sequence of ${sequence?.calls.length ?? 0} calls`"
      >
        <defs>
          <marker
            :id="mk.call"
            viewBox="0 0 12 12"
            markerWidth="12"
            markerHeight="12"
            markerUnits="userSpaceOnUse"
            orient="auto"
            refX="1"
            refY="6"
          ><path
            d="M0 0 12 6 0 12z"
            class="trace-seq__tip"
          /></marker>
          <marker
            :id="mk.err"
            viewBox="0 0 12 12"
            markerWidth="12"
            markerHeight="12"
            markerUnits="userSpaceOnUse"
            orient="auto"
            refX="1"
            refY="6"
          ><path
            d="M0 0 12 6 0 12z"
            class="trace-seq__tip trace-seq__tip--err"
          /></marker>
          <marker
            :id="mk.reply"
            viewBox="0 0 12 12"
            markerWidth="12"
            markerHeight="12"
            markerUnits="userSpaceOnUse"
            orient="auto"
            refX="10"
            refY="6"
          ><path
            d="M1 1 11 6 1 11"
            fill="none"
            stroke-width="1.8"
            class="trace-seq__chevron"
          /></marker>
          <marker
            :id="mk.replyErr"
            viewBox="0 0 12 12"
            markerWidth="12"
            markerHeight="12"
            markerUnits="userSpaceOnUse"
            orient="auto"
            refX="10"
            refY="6"
          ><path
            d="M1 1 11 6 1 11"
            fill="none"
            stroke-width="1.8"
            class="trace-seq__chevron trace-seq__chevron--err"
          /></marker>
        </defs>

        <g
          :transform="transform"
          data-test="seq-view"
        >
          <g
            v-for="l in layout.lifelines"
            :key="l.service"
          >
            <line
              :x1="l.x"
              :x2="l.x"
              y1="30"
              :y2="layout.height"
              class="trace-seq__lifeline"
            />
            <foreignObject
              :x="l.x - 80"
              y="2"
              width="160"
              height="26"
            >
              <div class="trace-seq__actor">
                {{ l.service }}
              </div>
            </foreignObject>
          </g>

          <rect
            v-for="(a, i) in layout.activations"
            :key="`act-${i}`"
            :x="a.x - 5"
            :y="a.y1"
            width="10"
            :height="Math.max(6, a.y2 - a.y1)"
            rx="2"
            class="trace-seq__activation"
          />

          <g
            v-for="(a, i) in layout.arrows"
            :key="`arrow-${i}`"
          >
            <path
              v-if="a.fromX === a.toX"
              :d="selfLoop(a.fromX, a.y)"
              fill="none"
              :class="['trace-seq__arrow', `trace-seq__arrow--${a.kind}`, { 'trace-seq__arrow--err': a.isError }]"
              :marker-end="`url(#${a.kind === 'call' ? (a.isError ? mk.err : mk.call) : a.isError ? mk.replyErr : mk.reply})`"
            />
            <line
              v-else
              :x1="a.fromX"
              :y1="a.y"
              :x2="a.kind === 'call' ? tip(a.fromX, a.toX) : a.toX"
              :y2="a.y"
              :class="['trace-seq__arrow', `trace-seq__arrow--${a.kind}`, { 'trace-seq__arrow--err': a.isError }]"
              :marker-end="`url(#${a.kind === 'call' ? (a.isError ? mk.err : mk.call) : a.isError ? mk.replyErr : mk.reply})`"
            />
            <text
              :x="Math.min(a.fromX, a.toX) + (a.fromX === a.toX ? 46 : 12)"
              :y="a.y - 7"
              :class="['trace-seq__label', { 'trace-seq__label--err': a.isError, 'trace-seq__label--late': a.late }]"
            >{{ fit(a.label, a.fromX === a.toX ? LANE - 60 : Math.abs(a.toX - a.fromX) - 24) }}<title>{{ a.label }}</title></text>
          </g>

          <text
            v-for="(n, i) in layout.notes"
            :key="`note-${i}`"
            :x="n.anchor === 'end' ? n.x - 12 : n.x + 12"
            :y="n.y"
            :text-anchor="n.anchor"
            class="trace-seq__note"
          >{{ n.text }}</text>
        </g>
      </svg>
    </div>

    <footer class="trace-seq__foot">
      <span><svg
        width="34"
        height="12"
        aria-hidden="true"
      ><line
        x1="0"
        y1="6"
        x2="22"
        y2="6"
        stroke-width="2"
        class="trace-seq__arrow"
      /><path
        d="M22 0 34 6 22 12z"
        class="trace-seq__tip"
      /></svg>call</span>
      <span><svg
        width="34"
        height="12"
        aria-hidden="true"
      ><line
        x1="0"
        y1="6"
        x2="30"
        y2="6"
        class="trace-seq__arrow trace-seq__arrow--reply"
      /><path
        d="M23 1 33 6 23 11"
        fill="none"
        stroke-width="1.8"
        class="trace-seq__chevron"
      /></svg>reply</span>
      <span><svg
        width="34"
        height="12"
        aria-hidden="true"
      ><line
        x1="0"
        y1="6"
        x2="22"
        y2="6"
        stroke-width="2"
        class="trace-seq__arrow trace-seq__arrow--err"
      /><path
        d="M22 0 34 6 22 12z"
        class="trace-seq__tip trace-seq__tip--err"
      /></svg>failed call or reply</span>
      <!-- Until the server adds the calls known from parent and child spans. -->
      <span
        v-if="layout?.arrows.length"
        data-test="seq-outgoing"
      >Only outgoing calls are shown; «Call graph» has the rest.</span>
    </footer>
  </section>
</template>

<style lang="scss" scoped>
.trace-seq {
  --seq-line: rgb(var(--gray-500));

  overflow: hidden;
  border: 1px solid var(--edge);
  border-radius: var(--card-r);
  background: var(--card);
  color: var(--text);
  font-size: 13px;
}

.trace-seq__capped {
  padding: 8px 14px;
  border-bottom: 1px solid var(--edge);
  color: var(--text-2);
}

.trace-seq__link {
  color: var(--link);

  &:hover {
    text-decoration: underline;
  }

  &:focus-visible {
    border-radius: 2px;
    outline: 2px solid var(--focus);
  }
}

.trace-seq__canvas {
  position: relative;
  overflow: hidden;
  cursor: grab;
  user-select: none;
  touch-action: none;

  &.is-dragging {
    cursor: grabbing;
  }

  &:focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: -2px;
  }
}

.trace-seq__svg {
  position: absolute;
  inset: 0;
  display: block;
  width: 100%;
  height: 100%;
}

.trace-seq__zoom {
  position: absolute;
  top: 8px;
  right: 8px;
  z-index: 1;
  display: flex;
  gap: 2px;
  align-items: center;
  padding: 2px;
  border: 1px solid var(--edge);
  border-radius: 8px;
  background: var(--card);
  cursor: default;

  // Not over the names of the services.
  @media (max-width: 700px) {
    top: auto;
    bottom: 8px;
  }
}

.trace-seq__zoom-value {
  @apply font-mono;

  width: 40px;
  color: var(--text-2);
  font-size: 11px;
  text-align: center;
}

.trace-seq__state {
  padding: 24px 14px;
  color: var(--text-2);
}

.trace-seq__foot {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 16px;
  padding: 8px 14px;
  border-top: 1px solid var(--edge);
  color: var(--text-3);
  font-size: 12px;

  span {
    display: inline-flex;
    gap: 6px;
    align-items: center;
  }
}

.trace-seq__actor {
  height: 26px;
  overflow: hidden;
  font-weight: 600;
  line-height: 26px;
  text-align: center;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.trace-seq__lifeline {
  stroke: var(--line);
  stroke-width: 1;
  stroke-dasharray: 4 4;
}

.trace-seq__activation {
  fill: var(--field);
  stroke: var(--seq-line);
  stroke-width: 1;
}

.trace-seq__arrow,
.trace-seq__chevron {
  stroke: var(--seq-line);
}

.trace-seq__tip {
  fill: var(--seq-line);
}

.trace-seq__arrow--call {
  stroke-width: 2;
}

.trace-seq__arrow--reply {
  stroke-width: 1.5;
  stroke-dasharray: 6 4;
}

.trace-seq__arrow--err,
.trace-seq__chevron--err {
  stroke: var(--err);
}

.trace-seq__tip--err {
  fill: var(--err);
}

.trace-seq__label,
.trace-seq__note {
  @apply font-mono;

  font-size: 11px;
}

.trace-seq__label {
  fill: var(--text);
  paint-order: stroke;
  stroke: var(--card);
  stroke-width: 4px;
}

.trace-seq__label--err {
  fill: var(--err);
}

.trace-seq__label--late {
  fill: var(--accent-text);
  font-weight: 600;
}

.trace-seq__note {
  fill: var(--text-2);
}
</style>
