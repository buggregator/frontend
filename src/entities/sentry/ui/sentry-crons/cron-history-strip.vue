<script lang="ts" setup>
import type { CronStripCell } from '../../lib/crons'

// The recent runs, oldest first: blue = OK, red = failed or timed out,
// hollow = missed, orange = running, dashed = unknown or no runs yet.
defineProps<{ cells: CronStripCell[]; summary: string }>()
</script>

<template>
  <div class="cron-strip">
    <div
      class="cron-strip__cells"
      role="img"
      :aria-label="`Recent runs: ${summary}`"
      :title="summary"
    >
      <template v-if="cells.length">
        <span
          v-for="cell in cells"
          :key="cell.key"
          class="cron-strip__cell"
          :class="[`cron-strip__cell--${cell.tone}`, `cron-strip__cell--${cell.status}`]"
          :title="cell.title"
        />
      </template>
      <template v-else>
        <span
          v-for="i in 6"
          :key="i"
          class="cron-strip__cell cron-strip__cell--none"
        />
      </template>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.cron-strip__cells {
  display: flex;
  gap: 2px;
  align-items: flex-end;
}

.cron-strip__cell {
  flex: none;
  width: 8px;
  height: 16px;
  border-radius: 2px;
  box-sizing: border-box;
}

.cron-strip__cell--ok {
  background: rgb(var(--blue-500));
}

.cron-strip__cell--err {
  background: var(--err);
}

.cron-strip__cell--miss {
  border: 1.5px solid var(--warn);
}

.cron-strip__cell--run {
  background: var(--accent);
  animation: cron-pulse 1.4s ease-in-out infinite;
}

.cron-strip__cell--wait,
.cron-strip__cell--none {
  background: transparent;
  border: 1px dashed var(--text-3);
}

@keyframes cron-pulse {
  50% {
    opacity: 0.4;
  }
}

@media (prefers-reduced-motion: reduce) {
  .cron-strip__cell--run {
    animation: none;
  }
}

</style>
