<script lang="ts" setup>
// Between two rows of a list that show only the clock: the day that begins
// here (`dayLabels`). Nothing where it does not change.
defineProps<{ day?: string }>()
</script>

<template>
  <h2
    v-if="day"
    class="day-line"
    data-test="day-line"
  >
    {{ day }}
  </h2>
</template>

<style lang="scss" scoped>
.day-line {
  padding: 6px 8px;
  color: var(--text-2);
  font-size: 12px;
  font-weight: 600;
  line-height: 18px;
}
</style>
