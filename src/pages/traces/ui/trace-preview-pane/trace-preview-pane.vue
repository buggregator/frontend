<script lang="ts" setup>
import { computed } from 'vue'
import {
  errorText,
  errorTitle,
  MiniWaterfall,
  splitRequest,
  spansLabel,
  traceStatusTone,
  useTraceRelated
} from '@/entities/sentry'
import type { SentryTrace, SentryTraceRelatedError } from '@/entities/sentry/types'
import { formatDate, fromNow } from '@/shared/lib/formats/date-time'
import { formatDuration } from '@/shared/lib/formats/format-duration'
import { RouteName } from '@/shared/types'
import { AppButton, EventTag, EventTile, IconSvg, SkeletonLoader, StatusPanel } from '@/shared/ui'

// The trace picked in the list, beside it (design #12459): the request, where
// its time went, its errors and logs (server#541), and the way to all of it.
const props = defineProps<{ trace: SentryTrace }>()
const emit = defineEmits<{ close: [] }>()

const { related, isLoading, error, reload } = useTraceRelated(() => props.trace.trace_id)

const request = computed(() => splitRequest(props.trace.transaction_name || ''))
const route = computed(() => request.value.route || props.trace.trace_id.slice(0, 12))
const meta = computed(() =>
  [
    formatDuration(props.trace.duration_ms ?? 0, { unit: 'ms', style: 'compact' }),
    spansLabel(props.trace.span_count ?? 0),
    ...(props.trace.services?.length ? [props.trace.services.join(', ')] : []),
    fromNow(props.trace.received_at)
  ].join(' · ')
)
const status = computed(() =>
  traceStatusTone(props.trace.status) === 'error' ? props.trace.status : ''
)
const spans = computed(() => props.trace.preview_spans ?? [])

const logsCount = computed(() => related.value?.logs_total ?? related.value?.logs.length ?? 0)
const SHOWN_LOGS = 8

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
const levelTone = (level: string) =>
  ({ fatal: 'err', error: 'err', warn: 'warn' })[level.toLowerCase()] ?? 'info'
const logTime = (ts: string) => formatDate(ts, 'HH:mm:ss')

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
      <div class="trace-preview__name">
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
          <EventTag
            v-if="status"
            tone="err"
          >
            {{ status }}
          </EventTag>
          {{ meta }}
        </p>
      </div>
      <AppButton
        variant="primary"
        icon="arrow-right"
        :to="traceLink"
        data-test="trace-preview-open"
      >
        Open
      </AppButton>
      <AppButton
        icon="times"
        icon-only
        variant="quiet"
        label="Close the trace panel"
        data-test="trace-preview-close"
        @click="emit('close')"
      />
    </header>

    <MiniWaterfall
      v-if="spans.length"
      class="trace-preview__spans"
      :spans="spans"
      :total-ms="trace.duration_ms ?? 0"
    />

    <div class="trace-preview__related">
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
        <template v-if="related.exceptions.length">
          <h3 class="trace-preview__heading">
            {{ related.exceptions.length === 1 ? 'Error' : 'Errors' }}
            <span class="trace-preview__count">{{ related.exceptions.length }}</span>
          </h3>
          <RouterLink
            v-for="err in related.exceptions"
            :key="err.id"
            :to="{ name: RouteName.SentryExceptionDetail, params: { id: err.id } }"
            class="trace-preview__error"
            data-test="trace-preview-error"
          >
            <EventTile
              type="sentry"
              size="s"
            />
            <span class="trace-preview__error-text">
              <span class="trace-preview__error-name">{{ errorTitle(err, 'Exception') }}</span>
              <span
                v-if="errorLine(err)"
                class="trace-preview__error-line"
              >{{ errorLine(err) }}</span>
            </span>
            <IconSvg
              name="chevron-right"
              size="sm"
            />
          </RouterLink>
        </template>

        <h3 class="trace-preview__heading">
          Logs <span class="trace-preview__count">{{ logsCount }}</span>
        </h3>
        <p
          v-for="log in related.logs.slice(0, SHOWN_LOGS)"
          :key="log.id"
          class="trace-preview__log"
          :title="log.body"
          data-test="trace-preview-log"
        >
          <span class="trace-preview__time">{{ logTime(log.timestamp) }}</span>
          <span :class="`trace-preview__level--${levelTone(log.level)}`">{{ log.level }}</span>
          <span class="trace-preview__log-text">{{ log.body }}</span>
        </p>
        <p
          v-if="!related.logs.length"
          class="trace-preview__hint"
        >
          No logs in this trace.
        </p>
      </template>
      <RouterLink
        :to="logsLink"
        class="trace-preview__link"
        data-test="trace-preview-logs"
      >
        All logs of this trace
      </RouterLink>
    </div>
  </aside>
</template>

<style lang="scss" scoped>
.trace-preview {
  overflow-y: auto;
  border-left: 1px solid var(--edge);
  background: var(--card);
  color: var(--text);
  font-size: 13px;
  line-height: 1.5;
}

.trace-preview__head {
  display: flex;
  gap: 6px;
  align-items: flex-start;
  padding: 12px 10px 12px 16px;
}

.trace-preview__name {
  flex: 1;
  min-width: 0;
}

.trace-preview__title {
  @apply font-mono;

  font-size: 14px;
  font-weight: 500;
  overflow-wrap: anywhere;
}

.trace-preview__method {
  color: var(--link);
}

.trace-preview__meta {
  color: var(--text-2);
  font-size: 12px;
  overflow-wrap: anywhere;
}

.trace-preview__spans {
  padding: 0 16px 14px;
}

.trace-preview__related {
  display: grid;
  gap: 5px;
  padding: 12px 16px 20px;
  border-top: 1px solid var(--edge);
}

.trace-preview__heading {
  font-weight: 600;

  &:not(:first-child) {
    margin-top: 8px;
  }
}

.trace-preview__count {
  @apply font-mono;

  margin-left: 2px;
  color: var(--text-3);
  font-size: 11.5px;
  font-weight: 500;
}

.trace-preview__error {
  display: flex;
  gap: 10px;
  align-items: center;
  margin: 0 -8px;
  padding: 5px 8px;
  border-radius: 6px;

  &:hover {
    background: var(--field);
  }

  &:focus-visible {
    outline: 2px solid var(--focus);
  }
}

.trace-preview__error-text {
  display: grid;
  flex: 1;
  min-width: 0;
}

.trace-preview__error-name {
  font-weight: 500;
  overflow-wrap: anywhere;
}

.trace-preview__error-line {
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  color: var(--text-2);
  font-size: 12px;
  overflow-wrap: anywhere;
}

.trace-preview__log {
  @apply font-mono;

  display: flex;
  gap: 10px;
  font-size: 12px;
  white-space: nowrap;
}

.trace-preview__log-text {
  overflow: hidden;
  text-overflow: ellipsis;
}

.trace-preview__time,
.trace-preview__hint {
  color: var(--text-3);
}

@each $tone in err, warn, info {
  .trace-preview__level--#{$tone} {
    color: var(--#{$tone});
  }
}

.trace-preview__link {
  justify-self: start;
  margin-top: 4px;
  color: var(--link);
  font-weight: 500;

  &:hover {
    text-decoration: underline;
  }
}
</style>
