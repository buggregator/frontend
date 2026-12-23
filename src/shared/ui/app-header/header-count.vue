<script lang="ts" setup>
import { computed } from 'vue'
import { countText } from '../../lib/formats/count-text'

// How many the list has, beside the page title: «13 of 500» while filtered.
const props = defineProps<{ shown: number; total?: number | null }>()
const text = computed(() => countText(props.shown, props.total))
</script>

<template>
  <span class="header-count" role="status" data-test="header-count">{{ text }}</span>
</template>

<style lang="scss" scoped>
.header-count {
  @apply flex-none self-center ml-2 px-1.5 py-0.5 rounded-full;
  @apply text-2xs font-mono tabular-nums whitespace-nowrap;
  @apply bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300;
}
</style>
