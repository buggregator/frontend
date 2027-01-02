<script lang="ts" setup>
// The right side while nothing is opened from the list; an empty sheet while
// the list is on its way.
defineProps<{ isLoading?: boolean }>()
</script>

<template>
  <main
    id="main-content"
    class="desk-sheet desk-empty"
    tabindex="-1"
  >
    <template v-if="!isLoading">
      <p class="desk-empty__title">
        Nothing is open
      </p>
      <p>Pick a row of the list, or press <kbd>J</kbd>.</p>
    </template>
  </main>
</template>

<style lang="scss">
.desk-empty {
  align-items: center;
  justify-content: center;
  gap: 4px;
  color: var(--text-2);

  &:focus {
    outline: none;
  }

  kbd {
    padding: 0 5px;
    border-radius: 4px;
    background: var(--field);
    font-family: inherit;
    font-size: 11px;
  }
}

.desk-empty__title {
  color: var(--text);
  font-size: 15px;
  font-weight: 600;
}
</style>
