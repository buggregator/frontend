<script lang="ts" setup>
import { ref } from 'vue'
import type { SentryTraceDetail } from '@/entities/sentry/types'
import { SegmentedControl } from '@/shared/ui'
import { TraceViews } from '../trace-views'

const props = defineProps<{ detail: SentryTraceDetail }>()
// What a span leads to besides the spans: the errors or the logs of the request.
const emit = defineEmits<{ section: [id: string] }>()

const VIEWS = [
  { value: 'waterfall', label: 'Waterfall', icon: 'view-waterfall' as const },
  { value: 'flame', label: 'Flame', icon: 'view-flame' as const },
  { value: 'graph', label: 'Services', icon: 'view-graph' as const },
  { value: 'sequence', label: 'Sequence', icon: 'view-sequence' as const }
]
const view = ref('waterfall')
const show = (next: string) => {
  if (next === 'errors' || next === 'logs') emit('section', next === 'errors' ? 'error' : 'logs')
  else view.value = next
}
</script>

<template>
  <div class="request-trace">
    <SegmentedControl
      v-model="view"
      :options="VIEWS"
      label="View of the trace"
      icon-only-on-phone
    />
    <TraceViews
      :detail="props.detail"
      :view="view"
      @view="show"
    />
  </div>
</template>

<style scoped>
.request-trace {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;
  justify-items: start;
}

.request-trace > :last-child {
  width: 100%;
}
</style>
