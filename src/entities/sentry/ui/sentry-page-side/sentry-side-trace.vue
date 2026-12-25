<script lang="ts" setup>
import { computed } from 'vue'
import { formatDuration } from '@/shared/lib/formats/format-duration'
import { RouteName } from '@/shared/types'
import { SectionCard } from '@/shared/ui'
import { traceLinkLabel } from '../../lib/trace-label'
import type { SentryTraceSummary } from '../../types'
import { MiniWaterfall } from '../mini-waterfall'

// The trace of the error in short, and the way to it (#9237).
const props = defineProps<{ trace: SentryTraceSummary }>()

const to = computed(() => ({
  name: RouteName.SentryTraceDetail,
  params: { traceId: props.trace.trace_id }
}))
</script>

<template>
  <SectionCard title="Trace">
    <template #actions>
      <RouterLink
        :to="to"
        class="side-trace__link"
        data-test="sentry-trace-link"
      >
        {{ traceLinkLabel(trace.span_count) }}
      </RouterLink>
    </template>
    <p class="side-trace__name">
      <span>{{ trace.transaction_name }}</span>
      <span
        v-if="trace.total_ms"
        class="side-trace__total"
        title="The whole trace, from its first start to its last end"
        data-test="sentry-trace-total"
      >{{ formatDuration(trace.total_ms, { unit: 'ms', style: 'compact' }) }}</span>
    </p>
    <MiniWaterfall
      :spans="trace.preview_spans"
      :total-ms="trace.duration_ms"
      :max-spans="5"
    />
  </SectionCard>
</template>

<style lang="scss" scoped>
.side-trace__link {
  padding: 0 6px;
  color: var(--link);
  font-size: 12.5px;
  font-weight: 500;

  &:hover {
    text-decoration: underline;
  }
}

.side-trace__name {
  @apply font-mono;

  display: flex;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 8px;
  color: var(--text-2);
  font-size: 12px;
  overflow-wrap: anywhere;
}

.side-trace__total {
  flex: none;
  color: var(--text);
  font-weight: 600;
}
</style>
