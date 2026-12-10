<script lang="ts" setup>
type Props = {
  name?: string
}

defineProps<Props>()
</script>

<template>
  <div
    class="ray-new-screen"
    data-test="ray-new-screen"
    role="separator"
    :aria-label="name ? `New screen: ${name}` : 'New screen'"
  >
    <span
      v-if="name"
      class="ray-new-screen__name"
    >{{ name }}</span>
  </div>
</template>

<style lang="scss" scoped>
.ray-new-screen {
  @apply flex items-center gap-2 py-1;
  @apply border-t-4 border-double border-gray-400 dark:border-gray-500;
}

.ray-new-screen__name {
  @apply pt-1 text-sm font-semibold text-gray-800 dark:text-gray-100;
}
</style>
