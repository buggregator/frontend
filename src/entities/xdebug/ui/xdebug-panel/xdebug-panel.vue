<script lang="ts" setup>
import { IconSvg } from '@/shared/ui'

// One part of the debugger under a name that folds it.
type Props = {
  title: string
  count?: number | null
  // At the right end of the name's line.
  note?: string
  // Closed at first.
  folded?: boolean
}

withDefaults(defineProps<Props>(), { count: null, note: '' })
</script>

<template>
  <details
    class="xdebug-panel"
    :open="!folded"
  >
    <summary class="xdebug-panel__head">
      <IconSvg
        class="xdebug-panel__fold"
        name="chevron-down"
        size="xs"
      />
      <span class="xdebug-panel__title">{{ title }}</span>
      <span
        v-if="count !== null"
        class="xdebug-panel__count"
      >{{ count }}</span>
      <span
        v-if="note"
        class="xdebug-panel__note"
      >{{ note }}</span>
    </summary>
    <slot />
  </details>
</template>

<style lang="scss" scoped>
.xdebug-panel {
  border-bottom: 1px solid var(--edge);

  &:not([open]) .xdebug-panel__fold {
    @apply -rotate-90;
  }
}

.xdebug-panel__head {
  @apply sticky top-0 z-[2] flex items-center gap-1.5 h-[34px] px-2 cursor-pointer list-none select-none;

  background: var(--card);
  color: var(--text);
  font-size: 13px;

  &::-webkit-details-marker {
    @apply hidden;
  }

  &:focus-visible {
    @apply outline-none ring-2 ring-inset ring-blue-500;
  }

  @media (max-width: 767px) {
    @apply h-11 px-3;
  }
}

.xdebug-panel__fold {
  @apply flex-none transition-transform motion-reduce:transition-none;
}

.xdebug-panel__title {
  @apply flex-none font-semibold;
}

.xdebug-panel__count {
  @apply font-mono;

  color: var(--text-3);
  font-size: 11.5px;
}

.xdebug-panel__note {
  @apply ml-auto min-w-0 truncate text-xs;

  color: var(--text-3);
}
</style>
