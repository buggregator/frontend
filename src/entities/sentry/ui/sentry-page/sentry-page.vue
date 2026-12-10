<script lang="ts" setup>
import moment from 'moment'
import { computed, ref, watch } from 'vue'
import { RouteName, type NormalizedEvent } from '@/shared/types'
import { EventDetailLayout, EventTabs, type TabItem } from '@/shared/ui'
import { resolveExceptionValues, sentryList, sentryMessageText } from '../../lib/resolve-exceptions'
import { traceLinkLabel } from '../../lib/trace-label'
import { useSentryRequests } from '../../lib/use-sentry-requests'
import type { Sentry, SentryBreadcrumb, SentryTraceSummary } from '../../types'
import { SentryException } from '../sentry-exception'
import { SentryEventFeedback } from '../sentry-feedback'
import { SentryPageApp } from '../sentry-page-app'
import { SentryPageBreadcrumbs } from '../sentry-page-breadcrumbs'
import { SentryPageDevice } from '../sentry-page-device'
import { SentryPageExtra } from '../sentry-page-extra'
import { SentryPageModules } from '../sentry-page-modules'
import { SentryPageRequest } from '../sentry-page-request'
import { SentryPageSdk } from '../sentry-page-sdk'
import { SentryPageTags } from '../sentry-page-tags'
import { TraceContextBlock } from '../trace-context-block'

type Props = {
  event: NormalizedEvent<Sentry>
}

const props = defineProps<Props>()

const formattedTimestamp = computed(() => {
  const ts = props.event.payload.timestamp
  if (typeof ts === 'number') return moment.unix(ts).format('DD.MM.YYYY HH:mm:ss')
  if (ts) return moment(ts).format('DD.MM.YYYY HH:mm:ss')
  return ''
})

const exceptionValues = computed(() => resolveExceptionValues(props.event.payload))
const mainException = computed(() => exceptionValues.value[0])
const exceptionsLength = computed(() => exceptionValues.value.length)

// Header helpers
const platform = computed(() => props.event.payload.platform || 'unknown')
const level = computed(() => props.event.payload.level || 'error')
const transaction = computed(() => props.event.payload.transaction)
const release = computed(() => props.event.payload.release)
const messageText = computed(() => sentryMessageText(props.event.payload))
const isMessageEvent = computed(() => !mainException.value && !!messageText.value)

const isHandled = computed(() => {
  if (!mainException.value?.mechanism) return undefined
  return mainException.value.mechanism.handled
})

// The feedback API matches the error's Sentry event id.
const feedbackEventId = computed(() => props.event.payload.event_id || props.event.id)

// Tab visibility
const hasException = computed(() => exceptionValues.value.length > 0)
// {values: [...]} or a bare list (sentry-go, #7098).
const breadcrumbs = computed(() => sentryList<SentryBreadcrumb>(props.event.payload.breadcrumbs))
const hasBreadcrumbs = computed(() => breadcrumbs.value.length > 0)
const hasRequest = computed(() => !!props.event.payload.request)
const hasModules = computed(
  () => props.event.payload.modules && Object.keys(props.event.payload.modules).length > 0
)
const hasExtra = computed(() => !!props.event.payload.extra)
const hasTraceContext = computed(() => !!props.event.payload.contexts?.trace)
const hasAppContext = computed(() => !!props.event.payload.contexts?.app)
const hasDeviceContext = computed(() => !!props.event.payload.contexts?.device)
const hasContextTab = computed(
  () =>
    hasTraceContext.value ||
    hasAppContext.value ||
    hasDeviceContext.value ||
    props.event.payload.contexts?.runtime ||
    props.event.payload.contexts?.os
)
const hasSdk = computed(() => !!props.event.payload.sdk)

// The tabs of the page, in the header's row 2 (#6737 A), with their counts.
const tabs = computed<TabItem[]>(() => {
  const list: (TabItem | false)[] = [
    hasException.value && { id: 'exceptions', label: 'Exceptions', count: exceptionsLength.value },
    hasBreadcrumbs.value && {
      id: 'breadcrumbs',
      label: 'Breadcrumbs',
      count: breadcrumbs.value.length
    },
    hasRequest.value && { id: 'request', label: 'Request' },
    !!hasContextTab.value && { id: 'context', label: 'Context' },
    hasSdk.value && { id: 'sdk', label: 'SDK' },
    !!hasModules.value && {
      id: 'modules',
      label: 'Modules',
      count: Object.keys(props.event.payload.modules!).length
    },
    hasExtra.value && { id: 'extra', label: 'Extra' }
  ]
  return list.filter((t): t is TabItem => !!t)
})
// Every panel stays mounted (v-show): its scroll and open frames survive a tab switch.
const has = (id: string) => tabs.value.some((t) => t.id === id)

const exceptionRefs = ref<HTMLElement[]>([])

const scrollToException = (idx: number) => {
  const el = exceptionRefs.value[idx]
  if (el) {
    el.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
}

// Trace summary for the "Trace context" block.
//
// The canonical event payload carries `contexts.trace.trace_id` but no
// information about whether a transaction was captured for that trace. We
// probe /api/sentry/traces/{traceId} on mount: when it returns we get real
// span counts/durations and the "View full trace" link can render; when it
// 404s we keep a minimal synthetic summary and the link stays hidden (the
// detail page would 404 anyway).
const traceId = computed(() => {
  const id = props.event.payload.contexts?.trace?.trace_id
  return typeof id === 'string' ? id : ''
})

const traceOp = computed(() => {
  const op = props.event.payload.contexts?.trace?.op
  return typeof op === 'string' ? op : ''
})

// SentrySpanPreview narrows peer_type to a fixed set of categories. Map
// anything else from the API response to null so the type checker is happy.
const normalizePeerType = (
  v: string | null | undefined
): 'db' | 'http' | 'cache' | 'queue' | null => {
  if (v === 'db' || v === 'http' || v === 'cache' || v === 'queue') return v
  return null
}

const buildSyntheticSummary = (): SentryTraceSummary => ({
  trace_id: traceId.value,
  transaction_name: props.event.payload.transaction ?? '',
  op: traceOp.value,
  duration_ms: 0,
  span_count: 0,
  preview_spans: []
})

const traceSummary = ref<SentryTraceSummary | null>(null)
const { getTraceDetail } = useSentryRequests()

const loadTraceSummary = async (id: string) => {
  if (!id) {
    traceSummary.value = null
    return
  }
  // Default to the synthetic summary so the block still shows the trace id
  // even if the probe fails.
  traceSummary.value = buildSyntheticSummary()
  try {
    const detail = await getTraceDetail(id)
    const spans = detail.spans ?? []
    traceSummary.value = {
      trace_id: detail.trace_id,
      transaction_name:
        detail.transaction?.transaction_name ?? props.event.payload.transaction ?? '',
      op: detail.transaction?.op ?? traceOp.value,
      duration_ms: detail.transaction?.duration_ms ?? 0,
      span_count: spans.length,
      preview_spans: spans.slice(0, 5).map((s) => ({
        span_id: s.span_id,
        op: s.op ?? '',
        description: s.description ?? '',
        start_offset_ms: s.start_offset_ms ?? 0,
        duration_ms: s.duration_ms ?? 0,
        peer_type: normalizePeerType(s.peer_type),
        is_error: s.is_error ?? false
      }))
    }
  } catch {
    // 404 / network error → synthetic summary already in place, link hidden.
  }
}

// The header link to the trace (#9237): shown only once the server has the
// trace (spans arrived), the same rule as «View full trace» in the Context tab.
const headerTrace = computed(() => {
  const s = traceSummary.value
  if (!s || !((s.span_count ?? 0) > 0 || (s.preview_spans?.length ?? 0) > 0)) return null
  return {
    to: { name: RouteName.SentryTraceDetail, params: { traceId: s.trace_id } },
    label: traceLinkLabel(s.span_count ?? 0, s.duration_ms ?? 0)
  }
})

watch(
  traceId,
  (id) => {
    loadTraceSummary(id)
  },
  { immediate: true }
)
</script>

<template>
  <EventDetailLayout>
    <template #header>
      <div class="sentry-header">
        <!-- Badges row -->
        <div class="sentry-header__badges">
          <span
            class="sentry-header__badge sentry-header__badge--level"
            :class="`sentry-header__badge--${level}`"
          >{{ level }}</span>

          <span class="sentry-header__badge sentry-header__badge--platform">
            {{ platform }}
          </span>

          <span
            v-if="isHandled !== undefined"
            class="sentry-header__badge"
            :class="isHandled ? 'sentry-header__badge--handled' : 'sentry-header__badge--unhandled'"
          >
            {{ isHandled ? 'Handled' : 'Unhandled' }}
          </span>

          <span
            v-if="transaction"
            class="sentry-header__meta"
          >{{ transaction }}</span>

          <span
            v-if="release"
            class="sentry-header__meta"
          >{{ release }}</span>

          <RouterLink
            v-if="headerTrace"
            :to="headerTrace.to"
            class="sentry-header__trace"
            data-test="sentry-header-trace"
          >
            {{ headerTrace.label }} <span aria-hidden="true">&rarr;</span>
          </RouterLink>
        </div>

        <!-- Exception title + message -->
        <template v-if="mainException">
          <h2 class="sentry-header__type">
            {{ mainException.type }}
          </h2>
          <pre class="sentry-header__message">{{ mainException.value }}</pre>
        </template>

        <!-- Message-only event -->
        <template v-else-if="isMessageEvent">
          <h2 class="sentry-header__type">
            Message
          </h2>
          <pre class="sentry-header__message">{{ messageText }}</pre>
        </template>

        <span class="sentry-header__date">{{ formattedTimestamp }}</span>
      </div>
    </template>

    <!-- What users wrote about this error (#6604); nothing when there is none. -->
    <SentryEventFeedback :event-id="feedbackEventId" />

    <!-- Tabbed content -->
    <EventTabs
      v-slot="{ tab }"
      :tabs="tabs"
      class="sentry-tabs"
    >
      <div
        v-if="has('exceptions')"
        v-show="tab === 'exceptions'"
        class="sentry-tab-content"
      >
        <div class="sentry-exceptions">
          <div
            v-for="(e, idx) in exceptionValues"
            :ref="
              (el) => {
                if (el) exceptionRefs[idx] = el as HTMLElement
              }
            "
            :key="`exception-${e.value}-${e.type}`"
            class="sentry-exceptions__item"
          >
            <!-- Rail -->
            <div class="sentry-exceptions__rail">
              <!-- Dot with arrow (clickable) or plain dot (last) -->
              <button
                v-if="idx < exceptionValues.length - 1"
                class="sentry-exceptions__dot"
                :class="{ 'sentry-exceptions__dot--first': idx === 0 }"
                title="Scroll to next exception"
                @click="scrollToException(idx + 1)"
              >
                <svg
                  viewBox="0 0 10 6"
                  fill="none"
                  class="sentry-exceptions__dot-arrow"
                >
                  <path
                    d="M1.5 1L5 4.5L8.5 1"
                    stroke="currentColor"
                    stroke-width="1.5"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  />
                </svg>
              </button>
              <span
                v-else
                class="sentry-exceptions__dot sentry-exceptions__dot--end"
              />

              <!-- Connecting line to next dot -->
              <div
                v-if="idx < exceptionValues.length - 1"
                class="sentry-exceptions__line"
              />
            </div>

            <!-- Exception card -->
            <div class="sentry-exceptions__card">
              <span
                v-if="idx > 0"
                class="sentry-exceptions__caused"
              >Caused by</span>
              <SentryException
                :exception="e"
                :max-frames="250"
              />
            </div>
          </div>
        </div>
      </div>

      <div
        v-if="has('breadcrumbs')"
        v-show="tab === 'breadcrumbs'"
        class="sentry-tab-content"
      >
        <SentryPageBreadcrumbs :breadcrumbs="breadcrumbs" />
      </div>

      <div
        v-if="has('request')"
        v-show="tab === 'request'"
        class="sentry-tab-content"
      >
        <SentryPageRequest :request="event.payload.request!" />
      </div>

      <div
        v-if="has('context')"
        v-show="tab === 'context'"
        class="sentry-tab-content sentry-tab-content--sections"
      >
        <SentryPageTags :payload="event.payload" />

        <TraceContextBlock
          v-if="hasTraceContext && traceSummary"
          :trace-summary="traceSummary"
        />

        <SentryPageApp
          v-if="hasAppContext"
          :app="event.payload.contexts!.app!"
        />

        <SentryPageDevice
          v-if="hasDeviceContext"
          :device="event.payload.contexts!.device!"
        />
      </div>

      <div
        v-if="has('sdk')"
        v-show="tab === 'sdk'"
        class="sentry-tab-content"
      >
        <SentryPageSdk :sdk="event.payload.sdk!" />
      </div>

      <div
        v-if="has('modules')"
        v-show="tab === 'modules'"
        class="sentry-tab-content"
      >
        <SentryPageModules
          :modules="event.payload.modules!"
          :platform="platform"
        />
      </div>

      <div
        v-if="has('extra')"
        v-show="tab === 'extra'"
        class="sentry-tab-content"
      >
        <SentryPageExtra :extra="event.payload.extra" />
      </div>
    </EventTabs>
  </EventDetailLayout>
</template>

<style lang="scss" scoped>
.sentry-header {
  @apply flex flex-col;
}

.sentry-header__badges {
  @apply flex flex-wrap items-center gap-1.5 mb-3;
}

.sentry-header__badge {
  @apply text-2xs font-semibold uppercase px-2 py-0.5 rounded;
}

.sentry-header__badge--level {
  @apply tracking-wide;
}

.sentry-header__badge--error,
.sentry-header__badge--fatal {
  @apply bg-red-100 dark:bg-red-500/15 text-red-700 dark:text-red-400;
}

.sentry-header__badge--warning {
  @apply bg-amber-100 dark:bg-amber-500/15 text-amber-700 dark:text-amber-400;
}

.sentry-header__badge--info {
  @apply bg-blue-100 dark:bg-blue-500/15 text-blue-700 dark:text-blue-400;
}

.sentry-header__badge--debug {
  @apply bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300;
}

.sentry-header__badge--platform {
  @apply bg-violet-100 dark:bg-violet-500/15 text-violet-700 dark:text-violet-400;
}

.sentry-header__badge--handled {
  @apply bg-green-100 dark:bg-green-500/15 text-green-700 dark:text-green-400;
}

.sentry-header__badge--unhandled {
  @apply bg-red-100 dark:bg-red-500/15 text-red-700 dark:text-red-400;
}

.sentry-header__meta {
  @apply text-2xs font-mono px-2 py-0.5 rounded;
  @apply bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400;
}

.sentry-header__trace {
  @apply text-xs font-medium px-2 py-0.5 rounded ml-auto;
  @apply text-blue-700 dark:text-blue-400 hover:underline;
  @apply focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-500;
}

.sentry-header__type {
  @apply font-bold text-base md:text-lg lg:text-xl break-all sm:break-normal mb-3;
}

.sentry-header__message {
  @apply text-xs break-words whitespace-pre-wrap;
  @apply p-2.5 rounded font-mono;
  @apply bg-gray-100 dark:bg-gray-800;
  @apply text-gray-600 dark:text-gray-300;
}

.sentry-header__date {
  @apply text-xs font-mono text-gray-500 dark:text-gray-400 mt-3 block;
}

/* Tabs */
.sentry-tabs {
  @apply -mx-5 md:-mx-6 lg:-mx-8;
}

.sentry-tab-content {
  @apply px-5 md:px-6 lg:px-8 py-5;
}

.sentry-tab-content--sections {
  @apply flex flex-col gap-6;
}

.sentry-exceptions {
  @apply flex flex-col;
}

.sentry-exceptions__item {
  @apply flex;
  scroll-margin-top: 80px;
}

/* Rail: column with dot at top, line filling the rest */
.sentry-exceptions__rail {
  @apply flex flex-col items-center flex-shrink-0;
  width: 28px;
  margin-right: 12px;
}

/* Dot: clickable circle with arrow */
.sentry-exceptions__dot {
  @apply flex items-center justify-center flex-shrink-0 rounded-full;
  @apply w-7 h-7;
  @apply bg-gray-100 dark:bg-gray-800;
  @apply border border-gray-200 dark:border-gray-700;
  @apply text-gray-500 dark:text-gray-400;
  @apply cursor-pointer transition-all duration-100;

  &:hover {
    @apply bg-gray-200 dark:bg-gray-700;
    @apply text-gray-600 dark:text-gray-300;
    @apply border-gray-300 dark:border-gray-600;
  }
}

.sentry-exceptions__dot--first {
  @apply bg-rose-50 dark:bg-rose-500/10;
  @apply border-rose-200 dark:border-rose-500/25;
  @apply text-rose-400 dark:text-rose-400;

  &:hover {
    @apply bg-rose-100 dark:bg-rose-500/20;
    @apply text-rose-500 dark:text-rose-300;
    @apply border-rose-300 dark:border-rose-500/40;
  }
}

.sentry-exceptions__dot--end {
  @apply w-3 h-3 cursor-default;
  @apply bg-gray-300 dark:bg-gray-600;
  @apply border-0;

  &:hover {
    @apply bg-gray-300 dark:bg-gray-600;
  }
}

.sentry-exceptions__dot-arrow {
  @apply w-3 h-3;
}

/* Vertical line connecting dot to next item's dot */
.sentry-exceptions__line {
  @apply flex-1;
  width: 2px;
  @apply bg-gray-200 dark:bg-gray-700;
}

.sentry-exceptions__card {
  @apply flex-1 min-w-0 pb-5;
}

.sentry-exceptions__caused {
  @apply text-2xs font-medium uppercase tracking-wide;
  @apply text-gray-500 dark:text-gray-400;
  @apply mb-1.5 block;
}
</style>
