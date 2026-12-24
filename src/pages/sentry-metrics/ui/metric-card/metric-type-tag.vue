<script lang="ts" setup>
import { METRIC_TYPE_LABELS } from '../../lib'

defineProps<{ type: string }>()
</script>

<template>
  <span class="metric-type-tag">{{ METRIC_TYPE_LABELS[type] ?? type }}</span>
</template>

<style lang="scss" scoped>
.metric-type-tag {
  @apply flex-none px-1.5 whitespace-nowrap;
  @apply text-gray-600 dark:text-gray-400 border-gray-300 dark:border-gray-600;
  border-width: var(--tag-edge, 1px);
  border-radius: var(--tag-r, 0.125rem);
  background: var(--tag-bg, none);
  font-size: var(--tag-size, 11px);
  line-height: var(--tag-h, 16px);
}
</style>
