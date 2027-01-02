<script lang="ts" setup>
// Looks like EventTag. That one lies in a chunk of the first load together with
// EventTile; used here alone it is cut out of there, and every look loads more.
defineProps<{ tone?: 'ok' | 'warn' | 'err' }>()
</script>

<template>
  <span
    class="plain-tag"
    :class="tone && `plain-tag--${tone}`"
  ><slot /></span>
</template>

<style lang="scss" scoped>
.plain-tag {
  @apply font-mono;

  flex: none;
  padding: 0 6px;
  border-radius: 5px;
  background: var(--field);
  color: var(--text-2);
  font-size: 11.5px;
  font-weight: 500;
  line-height: 18px;
  white-space: nowrap;
}

@each $tone in err, warn, ok {
  .plain-tag--#{$tone} {
    background: var(--#{$tone}-bg);
    color: var(--#{$tone});
  }
}
</style>
