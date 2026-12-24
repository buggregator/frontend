<script lang="ts" setup>
import { useTitle } from '@vueuse/core'
import moment from 'moment'
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { TraceRelatedLogs } from '@/widgets/ui'
import {
  SOURCE_LABEL,
  serviceColors,
  spansWithRoot,
  useSentryTraces,
  useTraceView,
  RequestTimeline,
  errorTitle,
  traceStatusTone,
  waterfallScale,
  TraceCallGraph,
  TraceFlameGraph,
  TraceInsight,
  TraceSequence,
  TraceWaterfall
} from '@/entities/sentry'
import type { SentryTraceDetail } from '@/entities/sentry/types'
import { formatDuration } from '@/shared/lib/formats/format-duration'
import { logger } from '@/shared/lib/logger'
import { RouteName } from '@/shared/types'
import {
  CopyButton,
  EventTag,
  type Fact,
  FactLine,
  HeaderToolbarPortal,
  IconSvg,
  SectionCard,
  SkeletonLoader,
  StatusPanel,
  Tabs,
  type TabItem,
  tabIdOf
} from '@/shared/ui'
import { useTraceMarkers } from '../../lib/use-trace-markers'

// The header names the page by the request.
const emit = defineEmits<{ name: [name: string] }>()

const { params } = useRoute()
const router = useRouter()
const traceId = params.traceId as string

useTitle(`Trace ${traceId} | Buggregator`)

const formatTime = (ts: string) => (ts ? moment(ts).fromNow() : '')

const { fetchDetail } = useSentryTraces()
const detail = ref<SentryTraceDetail | null>(null)
const loading = ref(false)
// Waterfall, the trace graphs (#6533 A) and the related lists in one view
// switch (#6543 B) in row 2 of the page header (#6737 A), the view in the
// URL (?view=…).
const { view, select: selectView } = useTraceView()

// Flame graph and call graph share the selected span; «Show in waterfall»
// opens that span in the waterfall.
const selectedSpanId = ref<string | null>(null)
const openSpanId = ref<string | null>(null)
const showInWaterfall = (spanId: string) => {
  selectedSpanId.value = spanId
  openSpanId.value = spanId
  selectView('waterfall')
}
// The views of a trace, then what else was sent with it.
const viewTabs = computed<TabItem[]>(() => [
  { id: 'request', label: 'Request' },
  { id: 'waterfall', label: 'Waterfall' },
  { id: 'flame', label: 'Flame graph' },
  { id: 'graph', label: 'Call graph' },
  { id: 'sequence', label: 'Sequence' },
  ...(detail.value?.related_errors.length
    ? [{ id: 'errors', label: 'Errors', count: detail.value.related_errors.length }]
    : []),
  ...(detail.value?.related_log_count
    ? [{ id: 'logs', label: 'Logs', count: detail.value.related_log_count }]
    : [])
])
const PANEL = 'trace-view-panel'
// A related list the trace does not have (an old link): the request view.
const activeTab = computed(() =>
  viewTabs.value.some((t) => t.id === view.value) ? view.value : 'request'
)
// Logs, mails and HTTP dumps with this trace id, Sentry errors and logs (#6715).
const { markers, error: markersError } = useTraceMarkers(detail)
const colors = computed(() => serviceColors(waterfallSpans.value))
const spanIds = computed(() => new Set(waterfallSpans.value.map((s) => s.span_id)))
// The graphs fill the page under the tabs (#6533 «fullheight»).
const isGraphTab = computed(() => ['flame', 'graph', 'sequence'].includes(activeTab.value))

// Spans, services and sources of the trace (#6523): a trace may run through
// a Sentry SDK service and OpenTelemetry ones.
const waterfallSpans = computed(() => (detail.value ? spansWithRoot(detail.value) : []))
const serviceCount = computed(
  () => new Set(waterfallSpans.value.map((s) => s.service_name).filter(Boolean)).size
)
const ms = (n: number) => formatDuration(n, { unit: 'ms', style: 'compact' })
const facts = computed<Fact[]>(() => {
  if (!detail.value) return []
  const { transaction, summary, spans } = detail.value
  const requestMs = transaction.duration_ms
  // Work that outlasts the request makes the trace longer (#9248).
  const traceMs = waterfallScale(waterfallSpans.value, requestMs)
  const failed = summary?.failed_spans ?? waterfallSpans.value.filter((s) => s.is_error).length
  // The rest of error_count: exceptions and error lines of the log (server#540).
  const errors = (summary?.error_count ?? 0) - (summary?.failed_spans ?? 0)
  const queries = waterfallSpans.value.filter((s) => s.peer_type === 'db')
  return [
    { label: 'Request', value: ms(requestMs), tone: isFailed.value ? 'err' : undefined },
    { label: 'Whole trace', value: Math.round(traceMs) > Math.round(requestMs) ? ms(traceMs) : '' },
    { label: 'Spans', value: String(summary?.span_count ?? spans.length) },
    { label: 'Services', value: serviceCount.value ? String(serviceCount.value) : '' },
    { label: 'Failed', value: failed ? String(failed) : '', tone: 'err', hint: 'Spans that failed' },
    {
      label: 'Errors',
      value: errors > 0 ? String(errors) : '',
      tone: 'err',
      hint: 'Exceptions and error lines of the log'
    },
    {
      label: 'Queries',
      value: queries.length
        ? `${queries.length}, ${ms(queries.reduce((sum, s) => sum + s.duration_ms, 0))}`
        : ''
    },
    { label: 'From', value: sources.value.join(', ') }
  ]
})
const isFailed = computed(() => traceStatusTone(detail.value?.transaction.status) === 'error')
const sources = computed(() =>
  (detail.value?.transaction.sources ?? []).map((s) => SOURCE_LABEL[s] ?? s)
)

// Deleted or a wrong link (404) is not «could not load»: a retry helps only
// the second.
const loadError = ref('')
const load = async () => {
  loading.value = true
  loadError.value = ''
  try {
    detail.value = await fetchDetail(traceId)
    emit('name', detail.value?.transaction.transaction_name || traceId.slice(0, 12))
  } catch (error) {
    logger(['UI: Failed to load trace detail', error])
    if ((error as { status?: number }).status !== 404) {
      loadError.value = error instanceof Error ? error.message : 'Request failed'
    }
  } finally {
    loading.value = false
  }
}
onMounted(load)
</script>

<template>
  <div class="trace-detail">
    <SkeletonLoader
      v-if="loading"
      variant="card"
      :rows="6"
      aria-label="Loading the trace"
    />

    <template v-else-if="detail">
      <HeaderToolbarPortal>
        <Tabs
          :model-value="activeTab"
          :tabs="viewTabs"
          label="Trace view"
          :panel-id="PANEL"
          test-prefix="view-tab-"
          @update:model-value="selectView"
        />
      </HeaderToolbarPortal>

      <FactLine
        class="trace-detail__facts"
        :facts="facts"
        data-test="trace-facts"
      >
        <EventTag
          v-if="isFailed"
          tone="err"
        >
          {{ detail.transaction.status }}
        </EventTag>
        <RouterLink
          v-if="detail.transaction.profile_uuid"
          :to="{
            name: RouteName.EventPage,
            params: { type: 'profiler', id: detail.transaction.profile_uuid }
          }"
          class="trace-detail__link"
          data-test="trace-profile-link"
          title="Open the profile the Sentry SDK sent with this transaction"
        >
          Profile
        </RouterLink>
        <span class="trace-detail__id">
          {{ detail.trace_id }}
          <CopyButton
            :text="detail.trace_id"
            label="Copy the id of the trace"
            icon-only
          />
        </span>
      </FactLine>

      <div
        :id="PANEL"
        role="tabpanel"
        :aria-labelledby="tabIdOf(PANEL, activeTab)"
        class="trace-detail__content"
        :class="{
          'trace-detail__content--graph': isGraphTab,
          'trace-detail__content--request': activeTab === 'request'
        }"
      >
        <RequestTimeline
          v-if="activeTab === 'request'"
          :detail="detail"
          :markers="markers"
          :markers-error="markersError"
        />

        <TraceWaterfall
          v-if="activeTab === 'waterfall'"
          :spans="waterfallSpans"
          :total-ms="detail.transaction.duration_ms"
          :trace-id="detail.trace_id"
          :open-span-id="openSpanId"
        />

        <TraceInsight
          v-if="activeTab === 'flame' || activeTab === 'graph'"
          :spans="waterfallSpans"
          @select="selectedSpanId = $event"
        />
        <TraceFlameGraph
          v-if="activeTab === 'flame'"
          :spans="waterfallSpans"
          :selected-span-id="selectedSpanId"
          @select="selectedSpanId = $event"
          @show-in-waterfall="showInWaterfall"
        />
        <TraceCallGraph
          v-if="activeTab === 'graph'"
          :spans="waterfallSpans"
          :selected-span-id="selectedSpanId"
          :trace-id="detail.trace_id"
          :related-errors="detail.related_errors"
          :related-log-count="detail.related_log_count"
          :profile-uuid="detail.transaction.profile_uuid"
          :root-span-id="detail.transaction.span_id"
          @select="selectedSpanId = $event"
          @show-in-waterfall="showInWaterfall"
          @open-view="selectView"
        >
          <template #span-logs="{ traceId: logsTrace, spanId, spanIds: logsSpans, showSpan }">
            <TraceRelatedLogs
              :trace-id="logsTrace"
              :span-id="spanId"
              :span-ids="logsSpans"
              @span="showSpan"
            />
          </template>
        </TraceCallGraph>
        <TraceSequence
          v-if="activeTab === 'sequence'"
          :trace-id="detail.trace_id"
          :colors="colors"
        />

        <SectionCard
          v-if="activeTab === 'errors'"
          flush
        >
          <RouterLink
            v-for="err in detail.related_errors"
            :key="err.id"
            :to="{ name: RouteName.SentryExceptionDetail, params: { id: err.id } }"
            class="trace-detail__error"
          >
            <IconSvg
              name="errors"
              size="sm"
              class="trace-detail__error-icon"
            />
            <span class="trace-detail__error-name">{{ errorTitle(err) }}</span>
            <span class="trace-detail__error-time">{{ formatTime(err.received_at) }}</span>
            <IconSvg
              name="chevron-right"
              size="sm"
              class="trace-detail__error-go"
            />
          </RouterLink>
        </SectionCard>

        <TraceRelatedLogs
          v-if="activeTab === 'logs'"
          :trace-id="detail.trace_id"
          :span-ids="spanIds"
          @span="showInWaterfall"
        />
      </div>
    </template>

    <StatusPanel
      v-else-if="loadError"
      tone="error"
      title="Could not load the trace"
      :text="loadError"
      action-label="Try again"
      @action="load"
    />

    <StatusPanel
      v-else
      title="Trace not found"
      text="This trace is not stored: it may have been deleted, or the link is wrong."
      action-label="Open all traces"
      data-test="trace-not-found"
      @action="router.push({ name: RouteName.SentryTraces })"
    />
  </div>
</template>

<style lang="scss" scoped>
.trace-detail {
  display: flex;
  flex-direction: column;
  height: 100%;
  color: var(--text);
}

.trace-detail__facts {
  align-items: center;
  padding: 12px 16px 10px;
}

.trace-detail__link {
  color: var(--link);
  font-weight: 500;

  &:hover {
    text-decoration: underline;
  }
}

.trace-detail__id {
  @apply font-mono;

  display: inline-flex;
  gap: 4px;
  align-items: center;
  color: var(--text-3);
  font-size: 12px;
  overflow-wrap: anywhere;
}

.trace-detail__content {
  flex: 1;
  overflow: auto;
  padding: 0 16px 16px;
}

// Edge to edge: the request view has its own padding and side panel.
.trace-detail__content--request {
  padding: 0;
}

// Edge to edge, down to the bottom of the screen; the graph scrolls itself.
.trace-detail__content--graph {
  display: flex;
  flex-direction: column;
  min-height: 420px;
  padding: 0;
  overflow: hidden;
}

.trace-detail__error {
  display: flex;
  gap: 10px;
  align-items: center;
  min-height: 38px;
  padding: 6px 14px;
  font-size: 13px;

  & + & {
    border-top: 1px solid var(--edge);
  }

  &:hover {
    background: var(--field);
  }

  &:focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: -2px;
  }
}

.trace-detail__error-icon {
  flex: none;
  color: var(--err);
}

.trace-detail__error-name {
  flex: 1;
  min-width: 0;
  font-weight: 500;
  overflow-wrap: anywhere;
}

.trace-detail__error-time,
.trace-detail__error-go {
  flex: none;
  color: var(--text-3);
}

@media (max-width: 700px) {
  .trace-detail__facts {
    padding: 10px;
  }

  .trace-detail__content:not(.trace-detail__content--request, .trace-detail__content--graph) {
    padding: 0 10px 10px;
  }
}
</style>
