<script lang="ts" setup>
import { computed, ref } from 'vue'
import {
  spansWithRoot,
  TraceCallGraph,
  TraceFlameGraph,
  TraceInsight,
  TraceSequence,
  TraceSpanRelated,
  TraceWaterfall
} from '@/entities/sentry'
import type { SentryTraceDetail } from '@/entities/sentry/types'
import TraceRelatedLogs from '../trace-related-logs/trace-related-logs.vue'

// The spans of a trace, drawn four ways: on the page of a trace and in the
// request it belongs to (Desk).
export type TraceView = 'waterfall' | 'flame' | 'graph' | 'sequence'

const props = defineProps<{ detail: SentryTraceDetail; view: string }>()
// «errors» and «logs» too: a span leads to what was sent within it.
const emit = defineEmits<{ view: [view: string] }>()

const spans = computed(() => spansWithRoot(props.detail))
const spanIds = computed(() => new Set(spans.value.map((s) => s.span_id)))

// «Show in waterfall» of a graph, a log or a note opens that span there.
const openSpanId = ref<string | null>(null)
const showInWaterfall = (spanId: string) => {
  openSpanId.value = spanId
  emit('view', 'waterfall')
}
defineExpose({ showInWaterfall })
</script>

<template>
  <TraceWaterfall
    v-if="view === 'waterfall'"
    :spans="spans"
    :total-ms="detail.transaction.duration_ms"
    :trace-id="detail.trace_id"
    :open-span-id="openSpanId"
  >
    <template #related="{ span }">
      <TraceSpanRelated
        :trace-id="detail.trace_id"
        :span-id="span.span_id"
        :span-ids="spanIds"
        :errors="detail.related_errors"
        :log-count="detail.related_log_count"
        :profile-uuid="detail.transaction.profile_uuid"
        :is-root="span.span_id === detail.transaction.span_id"
        @open-view="emit('view', $event)"
        @show-in-waterfall="showInWaterfall"
      >
        <template #logs="logs">
          <TraceRelatedLogs
            :trace-id="logs.traceId"
            :span-id="logs.spanId"
            :span-ids="logs.spanIds"
            @span="logs.showSpan"
          />
        </template>
      </TraceSpanRelated>
    </template>
  </TraceWaterfall>

  <div
    v-else-if="['flame', 'graph', 'sequence'].includes(view)"
    class="trace-views"
  >
    <TraceInsight
      :spans="spans"
      @show-in-waterfall="showInWaterfall"
    />
    <TraceFlameGraph
      v-if="view === 'flame'"
      :spans="spans"
      @show-in-waterfall="showInWaterfall"
    />
    <TraceCallGraph
      v-if="view === 'graph'"
      :spans="spans"
      @show-in-waterfall="showInWaterfall"
    />
    <TraceSequence
      v-if="view === 'sequence'"
      :trace-id="detail.trace_id"
    />
  </div>
</template>

<style scoped>
.trace-views {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;
}
</style>
