<script lang="ts" setup>
import { computed, ref, watch } from 'vue'
import { plainCountOf } from '@/shared/lib/formats/count-text'
import { RouteName } from '@/shared/types'
import { errorTitle } from '../../lib/error-title'
import { useSentryRequests } from '../../lib/use-sentry-requests'
import type { SentryRelatedError } from '../../types'

// What else the trace has about one span (#9243): its errors, its logs and the
// profile. The server says which span each error and log came from
// (server#543); an error list without span ids falls back to the trace's
// errors, a span with no logs to the trace's logs. The span's log list is the
// `logs` slot: the trace page puts the Logs rows there (widgets layer).

type Props = {
  traceId: string
  spanId: string
  // The trace's spans: a log row links its span when it is one of them.
  spanIds: Set<string>
  errors: SentryRelatedError[]
  logCount: number
  // The transaction's profile: it belongs to the root span.
  profileUuid?: string | null
  isRoot: boolean
}

const props = defineProps<Props>()
const emit = defineEmits<{
  'open-view': [view: 'errors' | 'logs']
  'show-in-waterfall': [spanId: string]
}>()

const knowsSpans = computed(() =>
  props.errors.some((e) => typeof e.span_id === 'string' && e.span_id !== '')
)
const spanErrors = computed(() =>
  knowsSpans.value ? props.errors.filter((e) => e.span_id === props.spanId) : []
)
const traceErrors = computed(() => (knowsSpans.value ? 0 : props.errors.length))

// How many logs this span wrote (#9279): one small request, the list on demand.
const { getTraceLogs } = useSentryRequests()
const spanLogCount = ref(0)
const logsOpen = ref(false)
let lastRequest = 0
watch(
  () => [props.traceId, props.spanId],
  async () => {
    const id = ++lastRequest
    spanLogCount.value = 0
    logsOpen.value = false
    if (!props.logCount) return
    try {
      const res = await getTraceLogs(props.traceId, 1, props.spanId)
      if (id !== lastRequest) return
      // A server without the span filter sends the whole trace: not this span's count.
      const filtered = res.data.every((l) => l.span_id === props.spanId)
      spanLogCount.value = filtered ? res.meta.total : 0
    } catch {
      // The trace's logs link stays.
    }
  },
  { immediate: true }
)
const traceLogs = computed(() => (spanLogCount.value ? 0 : props.logCount))

const profile = computed(() => (props.isRoot ? (props.profileUuid ?? '') : ''))
const hasAny = computed(
  () =>
    spanErrors.value.length > 0 ||
    traceErrors.value > 0 ||
    spanLogCount.value > 0 ||
    traceLogs.value > 0 ||
    profile.value !== ''
)
const showSpan = (spanId: string) => emit('show-in-waterfall', spanId)
const logsId = computed(() => `span-related-logs-${props.spanId}`)
</script>

<template>
  <div
    v-if="hasAny"
    class="span-related"
    data-test="span-related"
  >
    <div class="span-related__title">
      Also about this span
    </div>
    <ul class="span-related__list">
      <li
        v-for="err in spanErrors"
        :key="err.id"
      >
        <RouterLink
          :to="{ name: RouteName.SentryExceptionDetail, params: { id: err.id } }"
          class="span-related__link span-related__link--error"
          data-test="span-related-error"
        >
          {{ errorTitle(err) }}
        </RouterLink>
      </li>
      <li v-if="traceErrors">
        <button
          type="button"
          class="span-related__link span-related__link--error"
          data-test="span-related-trace-errors"
          @click="emit('open-view', 'errors')"
        >
          {{ plainCountOf(traceErrors, 'error') }} in this trace
        </button>
      </li>
      <li v-if="spanLogCount">
        <button
          type="button"
          class="span-related__link"
          data-test="span-related-span-logs"
          :aria-expanded="logsOpen"
          :aria-controls="logsId"
          @click="logsOpen = !logsOpen"
        >
          {{ plainCountOf(spanLogCount, 'log') }} in this span
        </button>
      </li>
      <li v-else-if="traceLogs">
        <button
          type="button"
          class="span-related__link"
          data-test="span-related-logs"
          @click="emit('open-view', 'logs')"
        >
          {{ plainCountOf(traceLogs, 'log') }} in this trace
        </button>
      </li>
      <li v-if="profile">
        <RouterLink
          :to="{ name: RouteName.EventPage, params: { type: 'profiler', id: profile } }"
          class="span-related__link"
          data-test="span-related-profile"
        >
          Profile
        </RouterLink>
      </li>
    </ul>
    <div
      v-if="logsOpen"
      :id="logsId"
      class="span-related__logs"
    >
      <slot
        name="logs"
        :trace-id="traceId"
        :span-id="spanId"
        :span-ids="spanIds"
        :show-span="showSpan"
      />
    </div>
  </div>
</template>

<style lang="scss" scoped>
.span-related {
  padding: 10px 14px;
  border: 1px solid var(--edge);
  border-radius: var(--card-r);
  background: var(--card);
  font-size: 13px;
}

.span-related__title {
  margin-bottom: 4px;
  font-weight: 600;
}

.span-related__list {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 16px;
}

.span-related__link {
  color: var(--link);
  text-align: left;
  overflow-wrap: anywhere;

  &:hover {
    text-decoration: underline;
  }

  &:focus-visible {
    border-radius: 2px;
    outline: 2px solid var(--focus);
    outline-offset: 2px;
  }
}

.span-related__logs {
  margin-top: 8px;
}

.span-related__link--error {
  color: var(--err);
}
</style>
