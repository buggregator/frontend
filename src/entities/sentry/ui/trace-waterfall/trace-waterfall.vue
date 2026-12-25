<script lang="ts" setup>
import { computed, defineAsyncComponent, nextTick, ref, watch } from 'vue'
import { formatDuration } from '@/shared/lib/formats/format-duration'
import { barGeometry, waterfallScale } from '../../lib/mini-waterfall'
import { longestSpanId, selfTimes } from '../../lib/trace-graph/trace-graph'
import type { SentrySpan } from '../../types'

// Loaded when a span is opened: keeps its styles out of the first load (bundle budget).
const SpanDetails = defineAsyncComponent(() => import('./span-details.vue'))

type Props = {
  spans: SentrySpan[]
  totalMs: number
  traceId?: string
  // A span to open and focus, e.g. from «Show in waterfall» on the graphs (#6533).
  openSpanId?: string | null
}

const props = defineProps<Props>()

type DisplaySpan = SentrySpan & { indent: number }

const displayList = computed<DisplaySpan[]>(() => {
  const spans = props.spans
  if (!spans.length) return []

  const childrenMap = new Map<string, SentrySpan[]>()

  for (const s of spans) {
    const pid = s.parent_span_id || '__root__'
    if (!childrenMap.has(pid)) childrenMap.set(pid, [])
    childrenMap.get(pid)!.push(s)
  }

  // DFS from roots (no parent or parent not in set)
  const spanIds = new Set(spans.map((s) => s.span_id))
  const roots = spans.filter((s) => !s.parent_span_id || !spanIds.has(s.parent_span_id))
  roots.sort((a, b) => a.start_offset_ms - b.start_offset_ms)

  const queue = roots.map((r) => ({ span: r, level: 0 }))
  const result: DisplaySpan[] = []

  while (queue.length) {
    const { span, level } = queue.shift()!
    result.push({ ...span, indent: level })
    const children = childrenMap.get(span.span_id) || []
    children.sort((a, b) => a.start_offset_ms - b.start_offset_ms)
    // Insert children at front of queue for DFS-like ordering
    queue.unshift(...children.map((c) => ({ span: c, level: level + 1 })))
  }

  return result
})

const self = computed(() => selfTimes(props.spans))

// 14 px a level; a deep trace takes smaller steps, or the names of its last
// spans would have no room.
const depth = computed(() => Math.max(1, ...displayList.value.map((s) => s.indent)))
const indent = (level: number) => ({ paddingLeft: `calc(${level} * min(14px, 35% / ${depth.value}))` })

const expandedSpans = ref(new Set<string>())

const toggleExpand = (spanId: string) => {
  if (expandedSpans.value.has(spanId)) {
    expandedSpans.value.delete(spanId)
  } else {
    expandedSpans.value.add(spanId)
  }
}

// Closed from the details (the phone sheet, Esc): focus goes back to its row.
const labels = ref<Record<string, HTMLElement>>({})
const closeDetails = async (spanId: string) => {
  expandedSpans.value.delete(spanId)
  await nextTick()
  labels.value[spanId]?.focus()
}

watch(
  () => props.openSpanId,
  async (id) => {
    if (!id) return
    expandedSpans.value.add(id)
    await nextTick()
    const label = labels.value[id]
    label?.focus()
    label?.scrollIntoView?.({ block: 'center' })
  },
  { immediate: true, flush: 'post' }
)

// The Service column shows once any span knows its service (OTel, #6523).
const hasServices = computed(() => props.spans.some((s) => !!s.service_name))

// The axis runs to the latest span end, not the root span end: a queue job
// may keep working after the request answered (#9248).
const scale = computed(() => waterfallScale(props.spans, props.totalMs))
// Where the request ended, in percent; null when every span fits in it.
const requestEnd = computed(() =>
  Math.round(scale.value) > Math.round(props.totalMs || 0) && props.totalMs > 0
    ? (props.totalMs / scale.value) * 100
    : null
)

const barStyle = (span: SentrySpan) => {
  const geo = barGeometry(span, scale.value)
  return geo ? { left: `${geo.left}%`, width: `${geo.width}%` } : {}
}

const ms = (n: number) => formatDuration(n, { unit: 'ms', style: 'compact' })
const TICKS = [0, 1 / 3, 2 / 3, 1]
const ticks = computed(() => (scale.value > 0 ? TICKS.map((at) => ms(Math.round(scale.value * at))) : []))

// Orange: the span that worked the longest itself.
const longest = computed(() => longestSpanId(props.spans))
const hint = computed(() =>
  [
    requestEnd.value !== null && `The dashed line: the request ended at ${ms(props.totalMs)}.`,
    longest.value && 'Orange: the span that took the most time itself.',
    'Press a row for details.'
  ]
    .filter(Boolean)
    .join(' ')
)
</script>

<template>
  <p
    v-if="!displayList.length"
    class="trace-wf__empty"
  >
    No spans found.
  </p>
  <div
    v-else
    class="trace-wf"
    :class="{ 'trace-wf--services': hasServices }"
  >
    <div class="trace-wf__card">
      <div
        class="trace-wf__head"
        aria-hidden="true"
      >
        <span v-if="hasServices">Service</span>
        <span>Operation</span>
        <span class="trace-wf__ticks">
          <span
            v-for="(tick, i) in ticks"
            :key="i"
          >{{ tick }}</span>
        </span>
        <span class="trace-wf__dur">Time</span>
      </div>

      <div
        v-for="span in displayList"
        :key="span.span_id"
        class="trace-wf__item"
      >
        <button
          :ref="(el) => { if (el) labels[span.span_id] = el as HTMLElement }"
          type="button"
          class="trace-wf__row"
          :class="{ 'trace-wf__row--open': expandedSpans.has(span.span_id) }"
          :title="span.description || span.op"
          :aria-expanded="expandedSpans.has(span.span_id)"
          data-test="wf-label"
          @click="toggleExpand(span.span_id)"
        >
          <span
            v-if="hasServices"
            class="trace-wf__service"
            data-test="wf-service"
          >{{ span.service_name ?? '' }}</span>

          <span
            class="trace-wf__name"
            :style="indent(span.indent)"
          >
            <span class="trace-wf__op">{{ span.op }}</span>
            <span class="trace-wf__desc">{{ span.description }}</span>
          </span>

          <span class="trace-wf__track">
            <span
              v-if="requestEnd !== null"
              class="trace-wf__request-mark"
              :style="{ left: `${requestEnd}%` }"
              data-test="wf-request-mark"
            />
            <span
              class="trace-wf__bar"
              :class="{
                'trace-wf__bar--error': span.is_error,
                'trace-wf__bar--longest': span.span_id === longest
              }"
              :style="barStyle(span)"
            />
          </span>

          <span
            class="trace-wf__dur"
            data-test="wf-dur"
          >
            <span
              v-if="span.is_error"
              class="trace-wf__failed"
            >failed</span>
            <span>{{ ms(span.duration_ms) }}</span>
          </span>
        </button>

        <!-- What the span knows (#6523): exception, attributes, events, links. -->
        <div
          v-if="expandedSpans.has(span.span_id)"
          class="trace-wf__details"
        >
          <SpanDetails
            :span="span"
            :trace-id="traceId"
            :self-ms="self.get(span.span_id)"
            @close="closeDetails(span.span_id)"
          >
            <template #related>
              <slot
                name="related"
                :span="span"
              />
            </template>
          </SpanDetails>
        </div>
      </div>
    </div>
    <p
      class="trace-wf__hint"
      data-test="wf-hint"
    >
      {{ hint }}
    </p>
  </div>
</template>

<style lang="scss" scoped>
.trace-wf {
  --wf-cols: minmax(0, 1.2fr) minmax(0, 2fr) 116px;

  max-width: 1400px;
  container-type: inline-size;
  color: var(--text);
}

.trace-wf--services {
  --wf-cols: 112px minmax(0, 1fr) minmax(0, 1.9fr) 116px;
}

.trace-wf__card {
  overflow: hidden;
  border: 1px solid var(--edge);
  border-radius: var(--card-r);
  background: var(--card);
}

.trace-wf__head,
.trace-wf__row {
  display: grid;
  grid-template-columns: var(--wf-cols);
  gap: 0 12px;
  align-items: center;
  width: 100%;
  padding: 0 14px;
  text-align: left;
}

.trace-wf__head {
  min-height: 32px;
  color: var(--text-3);
  font-size: 12px;
  font-weight: 500;
}

.trace-wf__ticks {
  @apply font-mono;

  display: flex;
  justify-content: space-between;
  font-size: 11px;
  font-weight: 400;
}

.trace-wf__item {
  border-top: 1px solid var(--edge);
}

.trace-wf__row {
  @apply font-mono;

  height: 30px;
  font-size: 12px;

  &:hover {
    background: var(--field);
  }

  &:focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: -2px;
  }
}

.trace-wf__row--open,
.trace-wf__row--open:hover {
  background: var(--chosen);
}

.trace-wf__service,
.trace-wf__name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.trace-wf__service {
  color: var(--text-2);
}

.trace-wf__op {
  margin-right: 7px;
  color: var(--link);
}

.trace-wf__track {
  position: relative;
  height: 100%;
}

.trace-wf__bar {
  position: absolute;
  top: 10px;
  min-width: 2px;
  height: 10px;
  border-radius: 2px;
  background: rgb(var(--blue-500));
}

.trace-wf__bar--longest {
  background: var(--accent);
}

.trace-wf__bar--error {
  background: var(--err-bg);
  box-shadow: inset 0 0 0 1.5px var(--err);
}

/* Where the root request ended; spans after it ran on (#9248). */
.trace-wf__request-mark {
  position: absolute;
  inset-block: 0;
  border-left: 1px dashed var(--text-3);
}

.trace-wf__dur {
  text-align: right;
  white-space: nowrap;
}

.trace-wf__failed {
  margin-right: 8px;
  color: var(--err);
  font-weight: 500;
}

.trace-wf__details {
  padding: 10px 14px 14px;
  border-top: 1px solid var(--edge);
  background: var(--code-bg);
}

.trace-wf__hint {
  padding: 8px 2px 0;
  color: var(--text-3);
  font-size: 12px;
}

.trace-wf__empty {
  padding: 32px;
  color: var(--text-2);
  text-align: center;
}

// Beside a wide menu the names need more of the row than the bars.
@container (max-width: 900px) {
  .trace-wf--services > * {
    --wf-cols: 96px minmax(0, 1.3fr) minmax(0, 1.6fr) 104px;
  }
}

// Phone: the name and the time, the bar under them.
@container (max-width: 640px) {
  .trace-wf__head,
  .trace-wf__service {
    display: none;
  }

  .trace-wf__item:first-of-type {
    border-top: 0;
  }

  .trace-wf__row {
    grid-template-columns: minmax(0, 1fr) auto;
    height: auto;
    padding: 7px 10px;
  }

  .trace-wf__track {
    grid-row: 2;
    grid-column: 1 / -1;
    height: 20px;
  }

  .trace-wf__bar {
    top: 6px;
  }

  .trace-wf__details {
    padding: 0;
  }
}
</style>
