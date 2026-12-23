<script lang="ts" setup>
import moment from 'moment'
import { computed, ref, watch } from 'vue'
import {
  errorText,
  errorTitle,
  MiniWaterfall,
  SOURCE_LABEL,
  ServiceChain,
  splitRequest,
  spansLabel,
  traceStatusTone,
  useTraceRelated
} from '@/entities/sentry'
import type { SentryTrace, SentryTraceRelatedError } from '@/entities/sentry/types'
import { formatDuration } from '@/shared/lib/formats/format-duration'
import { RouteName } from '@/shared/types'
import { SkeletonLoader, StatusPanel, Tabs, tabIdOf, type TabItem, IconSvg } from '@/shared/ui'

// The panel beside the trace list, menu variant C (#9246, design #9236 C):
// the selected trace in short — status, request, how long, where it went,
// its failing spans — and its errors and logs (server#541), with the way on
// to the logs of this trace and to the full trace.
const props = defineProps<{ trace: SentryTrace }>()
const emit = defineEmits<{ close: [] }>()

const { related, isLoading, error, reload } = useTraceRelated(() => props.trace.trace_id)

const tone = computed(() => traceStatusTone(props.trace.status))
const request = computed(() => splitRequest(props.trace.transaction_name || ''))
const route = computed(() => request.value.route || props.trace.trace_id.slice(0, 12))
const meta = computed(() =>
  [
    formatDuration(props.trace.duration_ms ?? 0, { unit: 'ms', style: 'compact' }),
    spansLabel(props.trace.span_count ?? 0),
  ].filter(Boolean)
)
const receivedAgo = computed(() => `${moment(props.trace.received_at).fromNow(true)} ago`)
const sources = computed(() => (props.trace.sources ?? []).map((s) => SOURCE_LABEL[s] ?? s))
// The failing spans first: they are why the trace is looked at.
const spans = computed(() =>
  [...(props.trace.preview_spans ?? [])].sort((a, b) => Number(b.is_error) - Number(a.is_error))
)

type Tab = 'errors' | 'logs'
const tab = ref<Tab>('errors')
const errorsCount = computed(() => related.value?.exceptions.length ?? 0)
const logsCount = computed(() => related.value?.logs_total ?? related.value?.logs.length ?? 0)
// Errors first when there are any, else the logs.
watch(related, (r) => {
  if (r) tab.value = r.exceptions.length || !r.logs.length ? 'errors' : 'logs'
})
const tabs = computed<TabItem[]>(() => [
  { id: 'errors', label: 'Errors', count: errorsCount.value || null },
  { id: 'logs', label: 'Logs', count: logsCount.value || null }
])
const PANEL = 'trace-preview-related'

const traceLink = computed(() => ({
  name: RouteName.SentryTraceDetail,
  params: { traceId: props.trace.trace_id }
}))
// The whole trace, as the count beside it: Logs would show the last hour only.
const logsLink = computed(() => ({
  name: RouteName.Logs,
  query: { trace: props.trace.trace_id, window: 'all' }
}))

// The unified stream's levels (#9258).
const LEVEL_TONE: Record<string, string> = {
  fatal: 'error',
  error: 'error',
  warn: 'warn'
}
const levelTone = (level: string) => LEVEL_TONE[level.toLowerCase()] ?? 'plain'
const logTime = (ts: string) => moment(ts).format('HH:mm:ss')

// «Mailer failed · app/Mailer.php:42»
const frameText = (f: SentryTraceRelatedError['frame']) =>
  f?.file ? `${f.file}${f.line ? `:${f.line}` : ''}` : ''
const errorLine = (err: SentryTraceRelatedError) =>
  [errorText(err), frameText(err.frame)].filter(Boolean).join(' · ')
</script>

<template>
  <aside
    class="trace-preview"
    aria-labelledby="trace-preview-title"
    data-test="trace-preview"
    @keydown.esc.stop="emit('close')"
  >
    <header class="trace-preview__head">
      <span
        class="trace-preview__status"
        :class="`trace-preview__status--${tone}`"
      ><IconSvg
         :name="tone === 'error' ? 'error' : tone === 'ok' ? 'check' : 'dot'"
         size="xs"
       />
        {{ trace.status || 'unset' }}</span>
      <span
        v-for="source in sources"
        :key="source"
        class="trace-preview__source"
      >{{
        source
      }}</span>
      <RouterLink
        :to="traceLink"
        class="trace-preview__open"
        data-test="trace-preview-open"
      >
        Open full trace <IconSvg
          name="arrow-right"
          size="xs"
        />
      </RouterLink>
      <button
        type="button"
        class="trace-preview__close"
        aria-label="Close the trace panel"
        data-test="trace-preview-close"
        @click="emit('close')"
      >
        <IconSvg
          name="times"
          size="md"
        />
      </button>
    </header>

    <h2
      id="trace-preview-title"
      class="trace-preview__title"
    >
      <span
        v-if="request.method"
        class="trace-preview__method"
      >{{ request.method }}</span>
      {{ route }}
    </h2>
    <p class="trace-preview__meta">
      {{ meta.join(' · ') }}<template v-if="trace.services?.length">
        · <ServiceChain :services="trace.services" />
      </template> · {{ receivedAgo }}
    </p>

    <MiniWaterfall
      v-if="spans.length"
      class="trace-preview__spans"
      :spans="spans"
      :total-ms="trace.duration_ms ?? 0"
      :max-spans="4"
    />

    <SkeletonLoader
      v-if="isLoading"
      variant="card"
      aria-label="Loading the errors and logs of this trace"
    />
    <StatusPanel
      v-else-if="error"
      tone="error"
      title="Could not load the errors and logs"
      :text="error"
      action-label="Try again"
      @action="reload"
    />
    <p
      v-else-if="!related"
      class="trace-preview__hint"
      data-test="trace-preview-unsupported"
    >
      This server does not list a trace's errors and logs here. Open the full trace to see them.
    </p>
    <template v-else>
      <Tabs
        v-model="tab"
        :tabs="tabs"
        label="Errors and logs of this trace"
        :panel-id="PANEL"
        test-prefix="trace-preview-tab-"
      />
      <div
        :id="PANEL"
        role="tabpanel"
        :aria-labelledby="tabIdOf(PANEL, tab)"
        class="trace-preview__panel"
      >
        <template v-if="tab === 'errors'">
          <ul
            v-if="related.exceptions.length"
            class="trace-preview__items"
          >
            <li
              v-for="err in related.exceptions"
              :key="err.id"
            >
              <RouterLink
                :to="{ name: RouteName.SentryExceptionDetail, params: { id: err.id } }"
                class="trace-preview__item trace-preview__item--error"
                data-test="trace-preview-error"
              >
                <span class="trace-preview__item-title"><IconSvg
                  name="error"
                  size="xs"
                /> {{ errorTitle(err, 'Exception') }}</span>
                <span
                  v-if="errorLine(err)"
                  class="trace-preview__item-text"
                >{{
                  errorLine(err)
                }}</span>
              </RouterLink>
            </li>
          </ul>
          <p
            v-else
            class="trace-preview__hint"
          >
            No exceptions in this trace.
          </p>
        </template>
        <template v-else>
          <ul
            v-if="related.logs.length"
            class="trace-preview__items"
          >
            <li
              v-for="log in related.logs.slice(0, 20)"
              :key="log.id"
              class="trace-preview__item"
              data-test="trace-preview-log"
            >
              <span class="trace-preview__item-title">
                <span class="trace-preview__time">{{ logTime(log.timestamp) }}</span>
                <span
                  class="trace-preview__level"
                  :class="`trace-preview__level--${levelTone(log.level)}`"
                >{{ log.level }}</span>
                <span class="trace-preview__time">{{ log.service_name || log.channel }}</span>
              </span>
              <span class="trace-preview__item-text">{{ log.body }}</span>
            </li>
          </ul>
          <p
            v-else
            class="trace-preview__hint"
          >
            No logs in this trace.
          </p>
        </template>
      </div>
    </template>

    <div class="trace-preview__actions">
      <RouterLink
        :to="logsLink"
        class="trace-preview__action"
        data-test="trace-preview-logs"
      >
        Logs of this trace<template v-if="logsCount"> · {{ logsCount }}</template>
      </RouterLink>
    </div>
  </aside>
</template>

<style lang="scss" scoped>
.trace-preview {
  @apply flex flex-col gap-3 p-4 text-xs overflow-y-auto;
  @apply bg-white dark:bg-gray-900 border-l border-gray-200 dark:border-gray-700;
}

.trace-preview__head {
  @apply flex items-center gap-2 flex-wrap;
}
.trace-preview__status {
  @apply px-1.5 py-0.5 rounded-[3px] font-mono font-semibold;
}
.trace-preview__status--error {
  @apply text-red-700 bg-red-50 dark:text-red-300 dark:bg-red-500/10;
}
.trace-preview__status--ok {
  @apply text-green-700 bg-green-50 dark:text-green-300 dark:bg-green-500/10;
}
.trace-preview__status--neutral {
  @apply text-gray-600 bg-gray-100 dark:text-gray-400 dark:bg-gray-800;
}
.trace-preview__source {
  @apply px-1.5 py-0.5 rounded-[3px] text-2xs;
  @apply text-gray-600 bg-gray-100 dark:text-gray-400 dark:bg-gray-800;
}
.trace-preview__open {
  @apply ml-auto text-blue-700 dark:text-blue-300 hover:underline whitespace-nowrap;
  @apply focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:focus-visible:ring-blue-400 rounded-[3px];
}
.trace-preview__close {
  @apply w-7 h-7 inline-flex items-center justify-center rounded-[3px] text-base;
  @apply text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800;
  @apply focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:focus-visible:ring-blue-400;
}

.trace-preview__title {
  @apply font-mono text-sm font-semibold text-gray-900 dark:text-gray-100 break-all;
}
.trace-preview__method {
  @apply text-gray-600 dark:text-gray-400 font-normal;
}
.trace-preview__meta {
  @apply -mt-2 text-gray-600 dark:text-gray-400;
}

.trace-preview__panel {
  @apply flex flex-col gap-2;
}
.trace-preview__items {
  @apply flex flex-col gap-1.5;
}
.trace-preview__item {
  @apply flex flex-col gap-0.5 px-2.5 py-2 rounded-[3px];
  @apply border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800;
}
a.trace-preview__item {
  @apply hover:bg-gray-100 dark:hover:bg-gray-700/60;
  @apply focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:focus-visible:ring-blue-400;
}
.trace-preview__item--error {
  @apply border-red-200 dark:border-red-500/40;
}
.trace-preview__item-title {
  @apply flex items-center gap-2 font-mono font-semibold text-gray-900 dark:text-gray-100;
}
.trace-preview__item--error .trace-preview__item-title {
  @apply text-red-700 dark:text-red-300;
}
.trace-preview__item-text {
  @apply text-gray-600 dark:text-gray-400 break-words line-clamp-2;
}
.trace-preview__time {
  @apply font-normal text-gray-600 dark:text-gray-400;
}
.trace-preview__level {
  @apply px-1 rounded-[3px] text-2xs uppercase;
}
.trace-preview__level--error {
  @apply text-red-700 bg-red-50 dark:text-red-300 dark:bg-red-500/10;
}
.trace-preview__level--warn {
  @apply text-amber-800 bg-amber-50 dark:text-amber-300 dark:bg-amber-500/10;
}
.trace-preview__level--plain {
  @apply text-gray-600 bg-gray-100 dark:text-gray-400 dark:bg-gray-700;
}

.trace-preview__hint {
  @apply text-gray-600 dark:text-gray-400;
}

.trace-preview__actions {
  @apply flex flex-wrap gap-2;
}
.trace-preview__action {
  @apply inline-flex items-center h-8 px-2.5 rounded-[3px] font-medium;
  @apply bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600;
  @apply text-gray-800 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700;
  @apply focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:focus-visible:ring-blue-400;
}
</style>
