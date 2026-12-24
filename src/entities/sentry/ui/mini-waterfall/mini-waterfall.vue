<script lang="ts" setup>
import { computed } from 'vue'
import { formatDuration } from '@/shared/lib/formats/format-duration'
import { barGeometry, waterfallScale } from '../../lib/mini-waterfall'
import type { SentrySpanPreview } from '../../types'

type Props = {
  spans: SentrySpanPreview[]
  totalMs: number
  maxSpans?: number
}

const props = withDefaults(defineProps<Props>(), {
  maxSpans: 3
})

const displaySpans = computed(() => props.spans.slice(0, props.maxSpans))

const scale = computed(() => waterfallScale(props.spans, props.totalMs))

const barStyle = (span: SentrySpanPreview) => {
  const bar = barGeometry(span, scale.value)
  if (!bar) return {}
  return {
    left: `${bar.left}%`,
    width: `${bar.width}%`
  }
}
</script>

<template>
  <div class="mini-wf">
    <div
      v-for="(span, i) in displaySpans"
      :key="i"
      class="mini-wf__row"
    >
      <span
        class="mini-wf__label"
        :title="span.description || span.op"
      >{{ span.description || span.op }}</span>
      <div class="mini-wf__track">
        <div
          class="mini-wf__bar"
          :class="{ 'mini-wf__bar--error': span.is_error }"
          :style="barStyle(span)"
        />
      </div>
      <span class="mini-wf__dur">{{ formatDuration(span.duration_ms, { unit: 'ms', style: 'compact' }) }}</span>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.mini-wf {
  @apply font-mono;

  display: grid;
  gap: 5px;
  font-size: 12px;
}

.mini-wf__row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) auto;
  gap: 12px;
  align-items: center;
}

.mini-wf__label {
  overflow: hidden;
  color: var(--text-2);
  text-overflow: ellipsis;
  white-space: nowrap;
}

// Hidden: no bar may widen the list around the card (frontend#390).
.mini-wf__track {
  position: relative;
  height: 8px;
  overflow: hidden;
}

.mini-wf__bar {
  position: absolute;
  top: 0;
  min-width: 2px;
  height: 100%;
  border-radius: 2px;
  background: rgb(var(--blue-500));
}

.mini-wf__bar--error {
  background: var(--err-bg);
  box-shadow: inset 0 0 0 1.5px var(--err);
}

.mini-wf__dur {
  min-width: 52px;
  color: var(--text-2);
  text-align: right;
}
</style>
