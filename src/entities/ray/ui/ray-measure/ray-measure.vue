<script lang="ts" setup>
import { computed } from 'vue'
import { formatDuration } from '@/shared/lib/formats/format-duration'
import { formatFileSize } from '@/shared/lib/formats/format-file-size'
import { EventNote } from '@/shared/ui'
import type { RayContentMeasure } from '../../types'

const props = defineProps<{ measure: RayContentMeasure }>()

// Two runs are compared by these numbers: a second keeps its milliseconds.
const took = (ms: number) => {
  if (ms > 0 && ms < 1) return `${ms.toFixed(2)} ms`
  if (ms >= 1000 && ms < 60_000) return `${+(ms / 1000).toFixed(3)} s`
  return formatDuration(ms || 0, { unit: 'ms', style: 'compact' })
}

const numbers = computed(() => {
  const { time_since_last_call: last, total_time: total } = props.measure
  const memory = props.measure.max_memory_usage_during_total_time
  return [
    { value: took(last), of: 'since the last call' },
    { value: took(total), of: 'since the first' },
    { value: memory ? formatFileSize(memory) : 'n/a', of: 'peak memory' }
  ]
})
</script>

<template>
  <EventNote
    v-if="measure.is_new_timer"
    icon="clock"
  >
    The timer started here.
  </EventNote>
  <dl
    v-else
    class="ray-measure"
  >
    <div
      v-for="number in numbers"
      :key="number.of"
      class="ray-measure__item"
    >
      <dd class="ray-measure__value">
        {{ number.value }}
      </dd>
      <dt class="ray-measure__of">
        {{ number.of }}
      </dt>
    </div>
  </dl>
</template>

<style lang="scss" scoped>
.ray-measure {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 24px;
}

.ray-measure__item {
  display: flex;
  align-items: baseline;
  gap: 8px;
}

.ray-measure__value {
  color: var(--text);
  font-size: 17px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.ray-measure__of {
  color: var(--text-2);
  font-size: 13px;
}
</style>
