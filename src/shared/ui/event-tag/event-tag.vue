<script lang="ts" setup>
import type { TagTone } from './types'

// A short fact about an event: its level, its size, how it was sent.
// `wrap`: a path or an address, whole on a narrow page.
defineProps<{ tone?: TagTone; wrap?: boolean }>()
</script>

<template>
  <span
    class="event-tag"
    :class="[tone && `event-tag--${tone}`, { 'event-tag--wrap': wrap }]"
  ><slot /></span>
</template>

<style lang="scss" scoped>
.event-tag {
  @apply font-mono;

  max-width: 100%;
  padding: 0 6px;
  overflow: hidden;
  border-radius: 5px;
  background: var(--field);
  color: var(--text-2);
  font-size: 11.5px;
  font-weight: 500;
  line-height: 18px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.event-tag--wrap {
  overflow-wrap: anywhere;
  white-space: normal;
}

@each $tone in err, warn, ok, info {
  .event-tag--#{$tone} {
    background: var(--#{$tone}-bg);
    color: var(--#{$tone});
  }
}
</style>
