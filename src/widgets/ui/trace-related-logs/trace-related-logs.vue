<script lang="ts" setup>
import { computed, ref, watch } from 'vue'
import { logKey, useSentryRequests, type LogLine } from '@/entities/sentry/lib'
import { describeLoadError } from '@/shared/lib/io'
import LogLineRow from '../log-line-row/log-line-row.vue'

// A trace's logs inline on the trace page (#6533 related-logs): the Logs
// page's rows — Monolog, Sentry and OpenTelemetry lines of the unified stream,
// as related_log_count counts them — oldest first; «span →» opens the line's
// span in the Waterfall. With `spanId`, one span's logs (the span panel of the
// call graph, #9279).

type Props = { traceId: string; spanIds: Set<string>; spanId?: string }

const props = defineProps<Props>()
const emit = defineEmits<{ span: [spanId: string] }>()

const { getTraceLogs } = useSentryRequests()
const logs = ref<LogLine[]>([])
const total = ref(0)
const page = ref(0)
const loading = ref(false)
const error = ref('')

let lastRequest = 0
const loadPage = async (next: number) => {
  const id = ++lastRequest
  const { traceId, spanId } = props
  loading.value = true
  error.value = ''
  try {
    const res = await getTraceLogs(traceId, next, spanId)
    if (id !== lastRequest) return
    // Lines of different sources may share an id: the key is both.
    const seen = new Set(next === 1 ? [] : logs.value.map(logKey))
    logs.value = [
      ...(next === 1 ? [] : logs.value),
      ...res.data.filter((l) => !seen.has(logKey(l)))
    ]
    total.value = res.meta.total
    page.value = next
  } catch (e) {
    if (id === lastRequest) error.value = describeLoadError(e)
  } finally {
    if (id === lastRequest) loading.value = false
  }
}
watch(
  () => [props.traceId, props.spanId],
  () => loadPage(1),
  { immediate: true }
)

// Time order reads with the waterfall; the server lists newest first.
const ordered = computed(() =>
  [...logs.value].sort((a, b) => a.timestamp.localeCompare(b.timestamp))
)
const hasMore = computed(() => logs.value.length < total.value)
</script>

<template>
  <section
    class="trace-logs"
    :aria-label="spanId ? 'Logs of this span' : 'Logs of this trace'"
    data-test="trace-related-logs"
  >
    <p
      v-if="loading && !logs.length"
      class="trace-logs__state"
    >
      Loading logs…
    </p>
    <p
      v-else-if="error && !logs.length"
      class="trace-logs__state"
    >
      Could not load the logs: {{ error }}
      <button
        type="button"
        class="trace-logs__link"
        @click="loadPage(1)"
      >
        Try again
      </button>
    </p>
    <p
      v-else-if="!logs.length"
      class="trace-logs__state"
    >
      No logs for this {{ spanId ? 'span' : 'trace' }}.
    </p>
    <template v-else>
      <LogLineRow
        v-for="line in ordered"
        :key="logKey(line)"
        :line="line"
        :trace-spans="spanIds"
        @span="emit('span', $event)"
      />
      <div
        v-if="hasMore || error"
        class="trace-logs__more"
      >
        <span
          v-if="error"
          class="trace-logs__err"
        >Could not load more: {{ error }}</span>
        <button
          type="button"
          class="trace-logs__link"
          :disabled="loading"
          data-test="trace-logs-more"
          @click="loadPage(page + 1)"
        >
          {{ loading ? 'Loading…' : `Show more (${total - logs.length} left)` }}
        </button>
      </div>
    </template>
  </section>
</template>

<style scoped>
.trace-logs {
  border: 1px solid var(--trace-logs-line, rgb(var(--gray-200)));
  border-radius: 4px;
  overflow: hidden;
}

.dark .trace-logs {
  --trace-logs-line: rgb(var(--gray-700));
}

.trace-logs__state {
  margin: 0;
  padding: 16px;
  font-size: 0.75rem;
  color: rgb(var(--gray-600));
}

.dark .trace-logs__state {
  color: rgb(var(--gray-400));
}

.trace-logs__more {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 12px;
}

.trace-logs__link {
  font-size: 0.75rem;
  color: rgb(var(--blue-600));
  border-radius: 4px;
}

.dark .trace-logs__link {
  color: rgb(var(--blue-400));
}

.trace-logs__link:hover {
  text-decoration: underline;
}

.trace-logs__link:focus-visible {
  outline: 2px solid rgb(var(--rose-500));
  outline-offset: 2px;
}

.trace-logs__err {
  font-size: 0.75rem;
  color: var(--kit-err, #dc2626);
}
</style>
