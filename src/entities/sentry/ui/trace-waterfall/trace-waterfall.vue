<script lang="ts" setup>
import { computed, defineAsyncComponent, nextTick, ref, watch } from 'vue'
import { barGeometry, waterfallScale } from '../../lib/mini-waterfall'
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
  if (!geo) return {}
  return {
    left: `${geo.left}%`,
    width: `${geo.width}%`,
    backgroundColor: opColor(span.peer_type, span.op)
  }
}

const opColor = (peerType: string | null, op?: string) => {
  if (peerType === 'db') return '#EF9F27'
  if (peerType === 'http') return '#85B7EB'
  if (peerType === 'cache') return '#5DCAA5'
  if (peerType === 'queue') return '#B4B2A9'
  if (op?.startsWith('http.server')) return '#AFA9EC'
  return '#AFA9EC'
}

const opBadgeClass = (peerType: string | null, op?: string) => {
  if (peerType === 'db') return 'wf-op--db'
  if (peerType === 'http') return 'wf-op--http'
  if (peerType === 'cache') return 'wf-op--cache'
  if (peerType === 'queue') return 'wf-op--queue'
  if (op?.startsWith('http.server')) return 'wf-op--server'
  return 'wf-op--default'
}

const truncate = (text: string, max: number) => {
  if (!text) return ''
  return text.length > max ? text.substring(0, max) + '...' : text
}
</script>

<template>
  <div class="trace-wf">
    <!-- Column header -->
    <div class="trace-wf__header">
      <div
        v-if="hasServices"
        class="trace-wf__col-service"
      >
        Service
      </div>
      <div class="trace-wf__col-label">
        Operation
      </div>
      <div class="trace-wf__col-bar">
        Timeline
        <span
          v-if="requestEnd !== null"
          class="trace-wf__request-end"
          data-test="wf-request-end"
        >· request ended at {{ Math.round(totalMs) }} ms</span>
      </div>
      <div class="trace-wf__col-dur">
        Duration
      </div>
    </div>

    <!-- Span rows -->
    <div
      v-for="(span, idx) in displayList"
      :key="span.span_id"
      class="trace-wf__row"
      :class="{
        'trace-wf__row--error': span.is_error,
        'trace-wf__row--even': idx % 2 === 0,
        'trace-wf__row--expanded': expandedSpans.has(span.span_id)
      }"
    >
      <div
        v-if="hasServices"
        class="trace-wf__service"
        :title="span.service_name ?? undefined"
        data-test="wf-service"
      >
        {{ span.service_name ?? '' }}
      </div>

      <!-- Label cell -->
      <div
        :ref="(el) => { if (el) labels[span.span_id] = el as HTMLElement }"
        class="trace-wf__label"
        :style="{ paddingLeft: `${span.indent * 16 + 8}px` }"
        :title="span.description || span.op"
        role="button"
        tabindex="0"
        :aria-expanded="expandedSpans.has(span.span_id)"
        data-test="wf-label"
        @click="toggleExpand(span.span_id)"
        @keydown.enter.prevent="toggleExpand(span.span_id)"
        @keydown.space.prevent="toggleExpand(span.span_id)"
      >
        <!-- Expand indicator -->
        <svg
          class="trace-wf__expand-icon"
          :class="{ 'trace-wf__expand-icon--open': expandedSpans.has(span.span_id) }"
          viewBox="0 0 10 6"
          fill="none"
        >
          <path
            d="M1.5 1L5 4.5L8.5 1"
            stroke="currentColor"
            stroke-width="1.5"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </svg>

        <span
          class="trace-wf__op-badge"
          :class="opBadgeClass(span.peer_type, span.op)"
        >
          {{ span.op }}
        </span>
        <span class="trace-wf__desc">{{ truncate(span.description || '', 40) }}</span>
      </div>

      <!-- Timeline bar cell -->
      <div class="trace-wf__track">
        <div
          v-if="requestEnd !== null"
          class="trace-wf__request-mark"
          :style="{ left: `${requestEnd}%` }"
          aria-hidden="true"
          data-test="wf-request-mark"
        />
        <div
          class="trace-wf__bar"
          :class="{ 'trace-wf__bar--error': span.is_error }"
          :style="barStyle(span)"
        />
      </div>

      <!-- Duration cell: the error label sits before the value, with a gap -->
      <div
        class="trace-wf__dur"
        data-test="wf-dur"
      >
        <span
          v-if="span.is_error"
          class="trace-wf__error-tag"
        >error</span>
        <span>{{ span.duration_ms }}ms</span>
      </div>

      <!-- Expanded details (#6523): exception, Attributes / Events / Links / Resource -->
      <div
        v-if="expandedSpans.has(span.span_id)"
        class="trace-wf__details"
      >
        <SpanDetails
          :span="span"
          :trace-id="traceId"
          @close="closeDetails(span.span_id)"
        />
      </div>
    </div>

    <div
      v-if="!displayList.length"
      class="trace-wf__empty"
    >
      No spans found.
    </div>
  </div>
</template>

<style lang="scss" scoped>
.trace-wf {
  @apply text-xs;
  @apply rounded overflow-hidden;
  @apply border border-gray-200 dark:border-gray-700;
}

.trace-wf__header {
  @apply flex items-center gap-2 px-3 py-2;
  @apply border-b border-gray-200 dark:border-gray-700;
  @apply bg-gray-50 dark:bg-gray-900;
  @apply text-2xs font-mono font-semibold uppercase tracking-wider;
  @apply text-gray-500 dark:text-gray-400;
}

.trace-wf__col-service,
.trace-wf__service {
  @apply w-28 flex-shrink-0 truncate;
}

.trace-wf__service {
  @apply font-mono text-2xs text-gray-600 dark:text-gray-400;
}

@media (max-width: 639px) {
  .trace-wf__col-service,
  .trace-wf__service {
    @apply hidden;
  }
}

.trace-wf__col-label {
  @apply w-56 lg:w-72 flex-shrink-0;
}
.trace-wf__col-bar {
  @apply flex-1 min-w-0;
}
.trace-wf__col-dur {
  @apply w-24 text-right flex-shrink-0;
}

.trace-wf__row {
  @apply flex flex-wrap items-center gap-2 px-3 py-1.5;
  @apply border-b border-gray-200 dark:border-gray-700;
  @apply bg-white dark:bg-gray-800;
  @apply transition-colors duration-100;

  &:last-child {
    @apply border-b-0;
  }

  &:hover {
    @apply bg-gray-50 dark:bg-gray-900;
  }
}

.trace-wf__row--even {
  @apply bg-gray-50/50 dark:bg-gray-800/50;

  &:hover {
    @apply bg-gray-50 dark:bg-gray-900;
  }
}

.trace-wf__row--error {
  @apply bg-red-50/50 dark:bg-red-500/5;

  &:hover {
    @apply bg-red-50 dark:bg-red-500/10;
  }
}

.trace-wf__row--expanded {
  @apply bg-gray-50 dark:bg-gray-900;
}

.trace-wf__label {
  @apply w-72 flex-shrink-0 truncate cursor-pointer flex items-center gap-1.5 rounded-sm;
  @apply focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-500;
}

.trace-wf__expand-icon {
  @apply w-2.5 h-2.5 flex-shrink-0 text-gray-500 dark:text-gray-400;
  transition: transform 0.15s ease;
}

.trace-wf__expand-icon--open {
  transform: rotate(180deg);
}

.trace-wf__op-badge {
  @apply inline-flex items-center px-1 py-0 rounded;
  @apply text-2xs font-semibold;
  @apply flex-shrink-0;
}

.wf-op--db {
  @apply text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-500/10;
}
.wf-op--http {
  @apply text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-500/10;
}
.wf-op--cache {
  @apply text-teal-700 dark:text-teal-400 bg-teal-50 dark:bg-teal-500/10;
}
.wf-op--queue {
  @apply text-gray-600 dark:text-gray-400 bg-gray-100 dark:bg-gray-600/50;
}
.wf-op--server {
  @apply text-violet-700 dark:text-violet-400 bg-violet-50 dark:bg-violet-500/10;
}
.wf-op--default {
  @apply text-violet-700 dark:text-violet-400 bg-violet-50 dark:bg-violet-500/10;
}

.trace-wf__desc {
  @apply text-gray-500 dark:text-gray-400 truncate font-mono text-2xs;
}

.trace-wf__track {
  @apply flex-1 h-4 relative rounded-sm;
  @apply bg-gray-100 dark:bg-gray-700;
}

.trace-wf__bar {
  @apply absolute top-0 h-full rounded-sm;
  min-width: 2px;
  @apply transition-all duration-100;
}

.trace-wf__request-end {
  @apply normal-case tracking-normal font-normal;
}

/* No room for the note on a phone; the dashed line stays. */
@media (max-width: 639px) {
  .trace-wf__request-end {
    @apply hidden;
  }
}

/* Where the root request ended; spans after it ran on (#9248). */
.trace-wf__request-mark {
  @apply absolute -top-1.5 -bottom-1.5 z-10 pointer-events-none;
  @apply border-l border-dashed border-gray-500 dark:border-gray-400;
}

.trace-wf__bar--error {
  outline: 1.5px solid #e24b4a;
}

.trace-wf__error-tag {
  @apply text-2xs font-semibold whitespace-nowrap;
  @apply text-red-600 dark:text-red-400;
}

.trace-wf__dur {
  @apply w-24 flex-shrink-0 inline-flex items-center justify-end gap-1.5;
  @apply font-mono text-gray-500 dark:text-gray-400;
}

/* Expanded attributes panel */
.trace-wf__details {
  @apply w-full py-2;
}

.trace-wf__empty {
  @apply py-8 text-center text-gray-500 dark:text-gray-400;
}
</style>
