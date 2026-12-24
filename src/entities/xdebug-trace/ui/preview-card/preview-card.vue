<script lang="ts" setup>
import { computed } from 'vue'
import { formatFileSize } from '@/shared/lib/formats/format-file-size'
import type { NormalizedEvent } from '@/shared/types'
import { FactLine, PreviewCard } from '@/shared/ui'
import { formatSeconds, traceSubtitle, traceTitle } from '../../lib/trace-format'
import type { XdebugTrace } from '../../types'

type Props = {
  event: NormalizedEvent<XdebugTrace>
}

const props = defineProps<Props>()

const facts = computed(() => {
  const { calls, duration, peak_memory: memory, max_depth: depth } = props.event.payload
  return [
    { label: 'Time', value: formatSeconds(duration) },
    { label: 'Calls', value: calls.toLocaleString('en-US') },
    { label: 'Peak memory', value: formatFileSize(memory) },
    { label: 'Depth', value: String(depth) }
  ]
})
</script>

<template>
  <PreviewCard
    :event="event"
    :title="traceTitle(event.payload)"
    :subtitle="traceSubtitle(event.payload)"
  >
    <FactLine
      class="function-trace-card__facts"
      :facts="facts"
    />
  </PreviewCard>
</template>

<style lang="scss" scoped>
.function-trace-card__facts {
  margin-top: 5px;
}
</style>
