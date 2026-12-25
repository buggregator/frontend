<script lang="ts" setup>
import { computed } from 'vue'
import type { SentryTraceDetail } from '@/entities/sentry/types'
import { SegmentedControl } from '@/shared/ui'
import { TRACE_VIEWS, TraceViews } from '../trace-views'

// `view`: from the address, so a link opens the same one.
const props = defineProps<{ detail: SentryTraceDetail; view: string }>()
// `section`: what a span leads to besides the spans, the errors or the logs of
// the request.
const emit = defineEmits<{ section: [id: string]; view: [id: string] }>()

const VIEWS = TRACE_VIEWS.map(({ id, label }) => ({ value: id, label, icon: `view-${id}` as const }))
const current = computed({
  get: () => (TRACE_VIEWS.some(({ id }) => id === props.view) ? props.view : 'waterfall'),
  set: (id) => emit('view', id)
})
const show = (next: string) => {
  if (next === 'errors' || next === 'logs') emit('section', next === 'errors' ? 'error' : 'logs')
  else current.value = next
}
</script>

<template>
  <div class="request-trace">
    <SegmentedControl
      v-model="current"
      :options="VIEWS"
      label="View of the trace"
      icon-only-on-phone
    />
    <TraceViews
      :detail="props.detail"
      :view="current"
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
