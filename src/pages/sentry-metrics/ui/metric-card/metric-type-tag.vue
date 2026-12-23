<script lang="ts" setup>
import { METRIC_TYPE_LABELS } from '../../lib'

defineProps<{ type: string }>()
</script>

<template>
  <span class="metric-type-tag">{{ METRIC_TYPE_LABELS[type] ?? type }}</span>
</template>

<style lang="scss" scoped>
.metric-type-tag {
  @apply flex-none px-1.5 rounded-sm border whitespace-nowrap;
  @apply text-gray-600 dark:text-gray-400 border-gray-300 dark:border-gray-600;
  font-size: 11px;
  line-height: 16px;
}
</style>
