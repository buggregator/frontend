<script lang="ts" setup>
// A line under a section of a request Trap cut (frontend#422).
defineProps<{ text: string }>()
</script>

<template>
  <p
    class="cut-note"
    role="note"
  >
    <span
      class="cut-note__mark"
      aria-hidden="true"
    >✂</span>
    {{ text }}
  </p>
</template>

<style lang="scss" scoped>
.cut-note {
  @apply flex items-center gap-1.5 mb-3 text-xs;
  @apply text-amber-800 dark:text-amber-300;
}

.cut-note__mark {
  @apply font-mono;
}
</style>
