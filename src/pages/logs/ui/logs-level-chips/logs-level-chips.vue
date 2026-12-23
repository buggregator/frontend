<script lang="ts" setup>
import { IconSvg } from '@/shared/ui'
import { LOG_LEVELS, isLevelOn, logLevelLabel, toggleLevel, type LogLevel } from '../../lib'

// «✓ Info 1208»: one toggle per level of the shared vocabulary (trace … fatal)
// with its count. All on is no pick. No counts (an older server): no numbers.
type Props = { counts?: Record<string, number> | null }

defineProps<Props>()
const levels = defineModel<LogLevel[]>({ default: () => [] })

const toggle = (level: LogLevel) => (levels.value = toggleLevel(levels.value, level, LOG_LEVELS))
const fmt = (n = 0) => n.toLocaleString('en-US')
</script>

<template>
  <div
    class="level-chips"
    role="group"
    aria-label="Levels"
  >
    <button
      v-for="level in LOG_LEVELS"
      :key="level"
      type="button"
      class="level-chips__chip"
      :class="[
        `level-chips__chip--${level}`,
        { 'level-chips__chip--on': isLevelOn(levels, level) }
      ]"
      :aria-pressed="isLevelOn(levels, level)"
      :aria-label="counts ? `${logLevelLabel(level)}, ${fmt(counts[level])} lines` : logLevelLabel(level)"
      :data-level="level"
      @click="toggle(level)"
    >
      <span
        class="level-chips__check"
        aria-hidden="true"
      ><IconSvg
        v-if="isLevelOn(levels, level)"
        name="check"
        size="xs"
      /></span>
      {{ logLevelLabel(level) }}
      <span
        v-if="counts"
        class="level-chips__count"
      >{{ fmt(counts[level]) }}</span>
    </button>
  </div>
</template>

<style lang="scss" scoped>
.level-chips {
  @apply flex min-w-0 rounded overflow-x-auto;
  @apply border border-gray-200 dark:border-gray-700;
}

.level-chips__chip {
  @apply inline-flex flex-shrink-0 items-center gap-1 h-7 px-2 whitespace-nowrap;
  @apply text-xs text-gray-500 dark:text-gray-400;
  @apply border-r last:border-r-0 border-gray-200 dark:border-gray-700;
  @apply hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors;

  &:focus-visible {
    @apply outline-none ring-2 ring-inset ring-blue-600 dark:ring-blue-400;
  }
}

.level-chips__chip--on {
  @apply font-medium text-gray-800 dark:text-gray-100;
}

.level-chips__check {
  @apply inline-flex w-3;
}

.level-chips__count {
  @apply font-mono tabular-nums text-2xs text-gray-500 dark:text-gray-400;
}

.level-chips__chip--on.level-chips__chip--warn .level-chips__count {
  @apply text-amber-700 dark:text-amber-400;
}

.level-chips__chip--on.level-chips__chip--error .level-chips__count,
.level-chips__chip--on.level-chips__chip--fatal .level-chips__count {
  @apply text-red-700 dark:text-red-400;
}
</style>
