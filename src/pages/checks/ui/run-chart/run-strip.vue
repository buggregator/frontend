<script lang="ts" setup>
import { computed } from 'vue'
import { countOf } from '@/shared/lib/formats/count-text'
import { badOf, highest, isRed, runBars, runTone, shortResult } from '../../lib'
import type { Run } from '../../types'

// The last runs of a check in its row: which were red, and how much.
const props = defineProps<{ runs: Run[] }>()

const COUNT = 20
const BOX = { left: 0, right: 100, top: 0, bottom: 26 }

// Oldest first, the newest at the right edge.
const shown = computed(() => props.runs.slice(0, COUNT).reverse())
const bars = computed(() => {
  const values = shown.value.map((run) => badOf(run) ?? (isRed(run) ? 1 : 0))
  const empty = Array.from({ length: COUNT - values.length }, () => null)
  return runBars([...empty, ...values], highest(values), BOX).slice(empty.length)
})
const label = computed(() => {
  const red = shown.value.filter(isRed).length
  return `${red} of the last ${countOf(shown.value.length, 'run')} red, now: ${shortResult(props.runs[0])}`
})
</script>

<template>
  <svg
    class="run-strip"
    viewBox="0 0 100 26"
    preserveAspectRatio="none"
    role="img"
    :aria-label="label"
  >
    <template
      v-for="(bar, i) in bars"
      :key="shown[i].event"
    >
      <rect
        v-if="bar"
        :class="`run-strip__bar--${runTone(shown[i])}`"
        :x="bar.x"
        :y="bar.y"
        :width="bar.width"
        :height="bar.height"
      />
    </template>
  </svg>
</template>

<style lang="scss" scoped>
@use 'src/shared/ui/time-chart/chart-tokens' as chart;

.run-strip {
  @include chart.tokens;

  display: block;
  width: 100%;
  height: 26px;
}

.run-strip__bar--bad {
  fill: var(--chart-error);
}

.run-strip__bar--ok {
  fill: var(--ok);
}

.run-strip__bar--warn {
  fill: var(--warn);
}

.run-strip__bar--none {
  fill: var(--chart-other);
}
</style>
