<script lang="ts" setup>
import { METRIC_TYPE_LABELS } from '../../lib'

defineProps<{ type: string }>()
</script>

<template>
  <span class="metric-type">{{ (METRIC_TYPE_LABELS[type] ?? type).toLowerCase() }}</span>
</template>

<style lang="scss" scoped>
.metric-type {
  flex: none;
  color: var(--text-3);
  font-size: 12px;
  white-space: nowrap;
}
</style>
