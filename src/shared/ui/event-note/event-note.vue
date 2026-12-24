<script lang="ts" setup>
import { computed } from 'vue'
import { IconSvg, type IconName } from '../icon-svg'

// One line that has to be read first: what is wrong with the event, or what to
// know before looking at it.
type Props = {
  tone?: 'err' | 'warn' | 'info'
  // Without it, the icon of the tone.
  icon?: IconName
}

const props = withDefaults(defineProps<Props>(), { tone: 'info', icon: undefined })

const ICONS = { err: 'error', warn: 'alert', info: 'info' } as const
const iconName = computed(() => props.icon ?? ICONS[props.tone])
</script>

<template>
  <div
    class="event-note"
    :class="`event-note--${tone}`"
  >
    <IconSvg
      :name="iconName"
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
  color: var(--text);
  font-size: 13px;
  line-height: 1.5;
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

  :deep(code) {
    @apply font-mono;

    font-size: 12px;
  }
}

@each $tone in err, warn, info {
  .event-note--#{$tone} {
    background: var(--#{$tone}-bg);

    .event-note__icon {
      color: var(--#{$tone});
    }
  }
}
</style>
