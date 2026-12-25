<script lang="ts" setup>
import { useElementSize, useMediaQuery, useScroll, useThrottleFn, useWindowSize } from '@vueuse/core'
import { storeToRefs } from 'pinia'
import { computed, nextTick, onMounted, ref, useId, watch } from 'vue'
import { describeLoadError } from '@/shared/lib/io'
import { useShell } from '@/shared/lib/shell'
import { useEventsStore } from '@/shared/stores'
import { AppButton, IconSvg, SectionCard, SkeletonLoader, StatusPanel } from '@/shared/ui'
import {
  boundsOf,
  buildServiceMap,
  callsText,
  formatMs,
  formatPercent,
  hotList,
  litPart,
  NODE_H,
  NODE_W,
  type HotSpotKind,
  type MapEdge,
  type MapNode,
  type MapSelection
} from '../../lib/service-map/service-map-model'
import { onSentryEvent } from '../../lib/use-sentry-events-bus'
import { useSentryRequests } from '../../lib/use-sentry-requests'
import type { SentryServiceMap } from '../../types'
import ServiceMapDrawer from './service-map-drawer.vue'

// Services and the calls between them over the period (#6533, design #12459).
// The weight of a line is how many calls went that way, red is one that fails;
// boxes, labels and the list under the map say the same in words. A press on
// a box or a line opens its numbers beside the map.

const { getServiceMap } = useSentryRequests()
const { period, activeProjectKey } = storeToRefs(useEventsStore())

const data = ref<SentryServiceMap | null>(null)
const loading = ref(false)
const error = ref<string | null>(null)

// Only the latest request may write: a slow «7 days» reply must not replace
// a newer «15 min» one, nor one project's map another's.
let lastRequest = 0
const load = async () => {
  const id = ++lastRequest
  loading.value = true
  error.value = null
  try {
    const res = await getServiceMap()
    if (id === lastRequest) data.value = res
  } catch (e) {
    if (id === lastRequest) error.value = describeLoadError(e)
  } finally {
    if (id === lastRequest) loading.value = false
  }
}
onMounted(load)
watch([period, activeProjectKey], load)
onSentryEvent(useThrottleFn(load, 5000, true), ['trace'])

const model = computed(() => (data.value ? buildServiceMap(data.value) : null))

// Selection: a service or a line; the rest dims (V1).
const selection = ref<MapSelection>(null)
const lit = computed(() => (model.value ? litPart(model.value, selection.value) : null))
// Focus goes back to what opened the panel when it closes (#6549).
let opener: HTMLElement | null = null
const select = (sel: MapSelection) => {
  if (!selection.value && sel) opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
  selection.value = sel && selection.value?.kind === sel.kind && selection.value.id === sel.id ? null : sel
}
const closePanel = () => {
  selection.value = null
  const back = opener
  opener = null
  if (back?.isConnected) nextTick(() => back.focus())
}
const root = ref<HTMLElement>()
watch(model, async (m) => {
  // A refresh keeps the selection while it is still on the map.
  if (!m || !selection.value || litPart(m, selection.value)) return
  const hadFocus = root.value?.contains(document.activeElement)
  selection.value = null
  await nextTick()
  // What had the focus left with the service.
  if (hadFocus && !root.value?.contains(document.activeElement)) scroller.value?.focus()
})
// The button leaves with the error.
const retry = () => {
  scroller.value?.focus()
  load()
}
const dimNode = (id: string) => !!lit.value && !lit.value.nodes.has(id)
const dimEdge = (id: string) => !!lit.value && !lit.value.edges.has(id)

// Where to look first: the lines that fail, are slow or carry the most.
const hot = computed(() => (model.value ? hotList(model.value) : []))
const hotText = (kind: HotSpotKind, e: MapEdge) => {
  if (kind === 'errors') return `${formatPercent(e.errorRate)} of ${callsText(e.count)} fail`
  if (kind === 'slowest') return `the slowest, p95 ${formatMs(e.p95)}`
  return `the busiest, ${formatPercent(e.share)} of what ${e.source} calls`
}

const callsOf = (n: MapNode) => {
  return n.hot
    ? `${n.inCount.toLocaleString('en')}, ${formatPercent(n.errorRate)} fail`
    : callsText(n.inCount)
}
const edgeLabel = (e: MapEdge) =>
  `${e.source} to ${e.target}${e.kind && `, ${e.kind}`}: ${callsText(e.count)}, ${formatPercent(e.share)} of ${e.source}` +
  `${e.errors ? `, ${formatPercent(e.errorRate)} failed` : ', no errors'}, p95 ${formatMs(e.p95)}`

// The whole map in view while it can be read (down to 70 %); a bigger one pans.
// As tall as the window leaves: over it the header, the period and the words,
// under it the list with a line for each place to look at. 2: its border.
const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)')
const scroller = ref<HTMLElement>()
const { width: room } = useElementSize(scroller)
const { height: windowHeight } = useWindowSize()
const shell = useShell()
const maxHeight = computed(() =>
  Math.max(360, windowHeight.value - 220 - (shell.value?.above ?? 0) - hot.value.length * 38)
)
const scale = computed(() =>
  model.value && room.value
    ? Math.max(0.7, Math.min(1, room.value / model.value.width, (maxHeight.value - 2) / model.value.height))
    : 1
)
// More of it below: the edge fades until it is scrolled there.
const { arrivedState } = useScroll(scroller)
const hasMore = computed(
  () => !!model.value && model.value.height * scale.value > maxHeight.value && !arrivedState.bottom
)
// What was picked in the list comes into view, with its neighbours.
watch(selection, async () => {
  await nextTick()
  const el = scroller.value
  const box = model.value && lit.value && boundsOf(model.value, lit.value.nodes)
  if (!el || !box) return
  const k = scale.value
  el.scrollTo?.({
    left: Math.max(0, (box.x + box.w / 2) * k - el.clientWidth / 2),
    top: Math.max(0, (box.y + box.h / 2) * k - el.clientHeight / 2),
    behavior: reducedMotion.value ? 'auto' : 'smooth'
  })
})

const onKeydown = (e: KeyboardEvent) => {
  if (e.key === 'Escape' && selection.value) {
    closePanel()
    e.preventDefault()
  }
}

const uid = useId()
const MARKERS = ['edge', 'err'] as const
const box = (at: { x: number; y: number }) => ({
  left: `${at.x}px`,
  top: `${at.y}px`,
  width: `${NODE_W}px`,
  height: `${NODE_H}px`
})
</script>

<template>
  <div
    ref="root"
    class="svc-map"
    data-test="service-map"
    @keydown="onKeydown"
  >
    <SkeletonLoader
      v-if="loading && !model"
      variant="card"
      :rows="4"
      aria-label="Loading the service map"
    />

    <StatusPanel
      v-else-if="error && !model?.nodes.length"
      tone="error"
      title="Could not load the service map"
      :text="error"
      action-label="Try again"
      @action="load"
    />

    <StatusPanel
      v-else-if="model && !model.nodes.length"
      title="No calls between services"
      text="Nothing in this period. Send traces from two or more services, or pick a longer period."
      data-test="svc-map-empty"
    />

    <template v-else-if="model">
      <p
        v-if="error"
        class="svc-map__stale"
        role="alert"
      >
        Could not refresh the map, it shows what came before: {{ error }}
        <AppButton
          :disabled="loading"
          @click="retry"
        >
          Try again
        </AppButton>
      </p>
      <p class="svc-map__about">
        Every service that sent a trace in this period. The dashed ones are only known from calls
        to them. A heavy line carries many calls, a red one fails.
      </p>

      <div
        class="svc-map__body"
        :class="{ 'svc-map__body--open': selection }"
      >
        <div
          ref="scroller"
          class="svc-map__scroller"
          :class="{ 'svc-map__scroller--more': hasMore }"
          :style="{ maxHeight: `${maxHeight}px` }"
          tabindex="-1"
        >
          <div :style="{ width: `${model.width * scale}px`, height: `${model.height * scale}px` }">
            <div
              class="svc-map__stage"
              role="group"
              :aria-label="`${model.nodes.length} services and ${model.edges.length} lines between them`"
              :style="{ width: `${model.width}px`, height: `${model.height}px`, transform: `scale(${scale})` }"
            >
              <svg
                class="svc-map__svg"
                :width="model.width"
                :height="model.height"
                aria-hidden="true"
              >
                <defs>
                  <marker
                    v-for="m in MARKERS"
                    :id="`svc-${uid}-${m}`"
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
                    class="svc-map__arrow"
                    :class="`svc-map__arrow--${m}`"
                  /></marker>
                </defs>
                <path
                  v-for="en in model.entries"
                  :key="en.id"
                  :d="en.d"
                  class="svc-map__line"
                  :class="{ 'is-dim': dimEdge(en.id) }"
                  :stroke-width="en.weight"
                  :marker-end="`url(#svc-${uid}-edge)`"
                />
                <path
                  v-for="e in model.edges"
                  :key="e.id"
                  :d="e.d"
                  class="svc-map__line"
                  :class="{ 'svc-map__line--err': e.isErr, 'is-dim': dimEdge(e.id) }"
                  :stroke-width="e.weight"
                  :marker-end="`url(#svc-${uid}-${e.isErr ? 'err' : 'edge'})`"
                />
              </svg>

              <div
                v-if="model.clients"
                class="svc-map__node svc-map__node--external"
                :class="{ 'is-dim': lit && !model.entries.some((en) => lit?.edges.has(en.id)) }"
                :style="box(model.clients)"
                data-test="svc-clients"
              >
                <span class="svc-map__name">clients</span>
                <span class="svc-map__calls">outside</span>
              </div>

              <button
                v-for="e in model.edges"
                :key="`l-${e.id}`"
                type="button"
                class="svc-map__label"
                :class="{
                  'svc-map__label--err': e.isErr,
                  'is-dim': dimEdge(e.id),
                  'is-on': selection?.kind === 'edge' && selection.id === e.id
                }"
                :style="{ left: `${e.label.x}px`, top: `${e.label.y}px` }"
                :aria-label="edgeLabel(e)"
                :title="edgeLabel(e)"
                :aria-pressed="selection?.kind === 'edge' && selection.id === e.id"
                :data-test="`svc-edge-${e.source}-${e.target}`"
                @click="select({ kind: 'edge', id: e.id })"
              >
                {{ formatMs(e.p95) }}
              </button>

              <button
                v-for="n in model.nodes"
                :key="n.id"
                type="button"
                class="svc-map__node"
                :class="{
                  'svc-map__node--err': n.hot,
                  'svc-map__node--external': n.external,
                  'is-dim': dimNode(n.id),
                  'is-on': selection?.kind === 'node' && selection.id === n.id
                }"
                :style="box(n)"
                :title="n.label"
                :aria-pressed="selection?.kind === 'node' && selection.id === n.id"
                :data-test="`svc-node-${n.id}`"
                @click="select({ kind: 'node', id: n.id })"
              >
                <span class="svc-map__name">{{ n.label }}</span>
                <span class="svc-map__calls">{{ callsOf(n) }}</span>
              </button>
            </div>
          </div>
        </div>

        <ServiceMapDrawer
          v-if="selection"
          :model="model"
          :selection="selection"
          @close="closePanel"
          @select="select"
        />
      </div>

      <SectionCard
        v-if="hot.length"
        title="Look here first"
        flush
        data-test="svc-hot-spots"
      >
        <button
          v-for="{ edge, kinds } in hot"
          :key="edge.id"
          type="button"
          class="svc-map__hot"
          :aria-pressed="selection?.kind === 'edge' && selection.id === edge.id"
          @click="select({ kind: 'edge', id: edge.id })"
        >
          <span
            class="svc-map__dot"
            :class="{ 'svc-map__dot--err': edge.isErr, 'svc-map__dot--warn': kinds[0] === 'slowest' }"
          />
          <span class="svc-map__hot-text">
            <b class="svc-map__hot-line">{{ edge.source }} <IconSvg
              name="arrow-right"
              size="xs"
            /><span class="sr-only">to</span> {{ edge.target }}{{ edge.kind && `, ${edge.kind}` }}</b>
            {{ kinds.map((k) => hotText(k, edge)).join(', ') }}
          </span>
          <IconSvg
            name="chevron-right"
            size="sm"
            class="svc-map__hot-go"
          />
        </button>
      </SectionCard>
    </template>
  </div>
</template>

<style lang="scss" scoped>
.svc-map {
  display: grid;
  gap: 12px;
  max-width: 1432px;
  padding: 12px 16px;
  container-type: inline-size;
  color: var(--text);
  font-size: 13px;
  line-height: 1.5;
}

.svc-map__stale {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 12px;
  align-items: center;
  color: var(--err);
}

.svc-map__about {
  color: var(--text-2);
}

.svc-map__body {
  display: grid;
  gap: 12px;
  align-items: start;
}

.svc-map__scroller {
  min-width: 0;
  overflow: auto;
  border: 1px solid var(--edge);
  border-radius: var(--card-r);
  background: var(--code-bg);
}

// Inside, so the scrollbar under it stays whole.
.svc-map__scroller--more::after {
  content: '';
  position: sticky;
  bottom: 0;
  left: 0;
  display: block;
  height: 56px;
  margin-top: -56px;
  background: linear-gradient(transparent, var(--code-bg));
  pointer-events: none;
}

.svc-map__stage {
  position: relative;
  transform-origin: 0 0;
}

.svc-map__svg {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

.svc-map__line,
.svc-map__arrow {
  fill: none;
  stroke: var(--svc-line);
}

.svc-map__line {
  transition: opacity 120ms;
}

.svc-map__arrow {
  stroke-width: 2;
}

.svc-map__line--err,
.svc-map__arrow--err {
  stroke: var(--err);
}

.svc-map__scroller {
  --svc-line: rgb(var(--gray-500));

  &:focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: 2px;
  }
}

.is-dim {
  opacity: 0.3;
}

.svc-map__label {
  position: absolute;
  padding: 0 5px;
  border-radius: 4px;
  background: var(--code-bg);
  color: var(--text-2);
  font-size: 12px;
  line-height: 18px;
  white-space: nowrap;
  transform: translate(-50%, -50%);
}

.svc-map__label--err {
  color: var(--err);
  font-weight: 600;
}

.svc-map__node {
  position: absolute;
  display: grid;
  align-content: center;
  padding: 0 12px;
  border: 1.25px solid var(--svc-line);
  border-radius: 6px 6px 18px 18px;
  background: var(--card);
  text-align: left;
  transition: opacity 120ms;
}

.svc-map__name,
.svc-map__calls {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.svc-map__name {
  font-weight: 600;
}

.svc-map__calls {
  color: var(--text-2);
  font-size: 12px;
}

.svc-map__node--external {
  border-style: dashed;
  background: var(--page);
}

.svc-map__node--err {
  border-color: var(--err);

  .svc-map__calls {
    color: var(--err);
    font-weight: 600;
  }
}

button.svc-map__node:hover,
.svc-map__label:hover {
  background: var(--field);
}

.svc-map__node.is-on,
.svc-map__label.is-on {
  border-color: var(--focus);
  background: var(--chosen);
  box-shadow: 0 0 0 1px var(--focus);
}

.svc-map__node:focus-visible,
.svc-map__label:focus-visible,
.svc-map__hot:focus-visible {
  outline: 2px solid var(--focus);
  outline-offset: 2px;
}

.svc-map__hot {
  display: flex;
  gap: 12px;
  align-items: center;
  width: 100%;
  min-height: 38px;
  padding: 7px 14px;
  text-align: left;

  & + & {
    border-top: 1px solid var(--edge);
  }

  &:hover {
    background: var(--field);
  }

  &[aria-pressed='true'] {
    background: var(--chosen);
  }

  &:focus-visible {
    outline-offset: -2px;
  }
}

.svc-map__dot {
  flex: none;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--text-3);
}

.svc-map__dot--warn {
  background: var(--warn);
}

.svc-map__dot--err {
  background: var(--err);
}

.svc-map__hot-text {
  flex: 1;
  min-width: 0;
  color: var(--text-2);
  overflow-wrap: anywhere;
}

.svc-map__hot-line {
  @apply font-mono;

  margin-right: 6px;
  color: var(--text);
  font-size: 12.5px;
  font-weight: 600;

  svg {
    display: inline;
  }
}

.svc-map__hot-go {
  flex: none;
  color: var(--text-3);
}

@container (min-width: 900px) {
  .svc-map__body--open {
    grid-template-columns: minmax(0, 1fr) 340px;
  }
}

@media (max-width: 700px) {
  .svc-map {
    padding: 10px;
  }
}
</style>
