<script lang="ts" setup>
type Props = {
  text: string
}

defineProps<Props>()
</script>

<template>
  <p
    class="ray-notify"
    data-test="ray-notify"
  >
    {{ text }}
  </p>
</template>

<style lang="scss" scoped>
.ray-notify {
  @apply text-sm break-words whitespace-pre-wrap;
  @apply px-3 py-2 rounded;
  @apply bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700;
}
</style>
