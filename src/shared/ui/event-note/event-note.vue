<script lang="ts" setup>
import { IconSvg, type IconName } from '../icon-svg'

// One thing to know before reading on: a rule answered, the body is cut, the
// mail was refused.
withDefaults(defineProps<{ icon: IconName; tone?: 'info' | 'warn' | 'err' }>(), { tone: 'info' })
</script>

<template>
  <div
    class="event-note"
    :class="`event-note--${tone}`"
  >
    <IconSvg
      :name="icon"
      size="sm"
      class="event-note__icon"
    />
    <div class="event-note__text">
      <slot />
    </div>
  </div>
</template>

<style lang="scss" scoped>
.event-note {
  display: flex;
  gap: 10px;
  padding: 9px 12px;
  border-radius: 6px;
  font-size: 13px;
  line-height: 1.5;
}

@each $tone in info, warn, err {
  .event-note--#{$tone} {
    background: var(--#{$tone}-bg);

    .event-note__icon {
      color: var(--#{$tone});
    }
  }
}

.event-note__icon {
  flex: none;
  margin-top: 3px;
}

.event-note__text {
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;

  :deep(a) {
    color: var(--link);
    font-weight: 500;

    &:hover {
      text-decoration: underline;
    }
  }
}
</style>
