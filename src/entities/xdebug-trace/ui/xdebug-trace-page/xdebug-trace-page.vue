<script lang="ts" setup>
import { computed } from 'vue'
import { formatDate } from '@/shared/lib/formats/date-time'
import { formatFileSize } from '@/shared/lib/formats/format-file-size'
import type { NormalizedEvent } from '@/shared/types'
import { EventNote, EventView, FactLine } from '@/shared/ui'
import { formatSeconds, traceSubtitle, traceTitle } from '../../lib/trace-format'
import type { XdebugTrace } from '../../types'
import { useTraceSections } from './use-trace-sections'

type Props = {
  event: NormalizedEvent<XdebugTrace>
}

const props = defineProps<Props>()

const { sections, summary } = useTraceSections(() => props.event)

const facts = computed(() => {
  const p = props.event.payload
  const own = summary.value ? `, ${summary.value.user_calls.toLocaleString('en-US')} yours` : ''
  return [
    { label: 'Time', value: formatSeconds(p.duration) },
    { label: 'Calls', value: `${p.calls.toLocaleString('en-US')}${own}` },
    { label: 'Peak memory', value: formatFileSize(p.peak_memory) },
    { label: 'Depth', value: String(p.max_depth) },
    { label: 'File', value: formatFileSize(p.size), hint: 'The trace as it is stored' }
  ]
})
const time = computed(() => (props.event.date ? formatDate(props.event.date) : ''))
</script>

<template>
  <EventView
    :type="event.type"
    :title="traceTitle(event.payload)"
    :subtitle="traceSubtitle(event.payload)"
    :sections="sections"
  >
    <template
      v-if="event.payload.truncated"
      #note
    >
      <EventNote
        tone="warn"
        class="function-trace__cut"
        data-test="trace-cut"
      >
        <b>The trace is cut:</b> it hit the size limit or has no end. Calls after the cut are missing,
        and calls still running at that point show «no exit».
      </EventNote>
    </template>

    <template #facts>
      <FactLine :facts="facts" />
      <time
        v-if="time"
        class="function-trace__time"
      >{{ time }}</time>
    </template>
  </EventView>
</template>

<style lang="scss" scoped>
.function-trace__cut {
  margin-bottom: 12px;
}

.function-trace__time {
  margin-left: 8px;
  color: var(--text-3);
  font-size: 12.5px;
  font-variant-numeric: tabular-nums;
}
</style>
