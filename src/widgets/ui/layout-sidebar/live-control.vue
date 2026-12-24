<script lang="ts" setup>
import { computed } from 'vue'
import { useEventsStore } from '@/shared/stores'
import { IconSvg } from '@/shared/ui'
import { useLiveState } from './use-live-state'

// The last thing in the menu (#11898): the connection and the one pause of the
// app. While there is no connection a click does nothing: it retries by itself.
const props = defineProps<{ collapsed?: boolean }>()

const events = useEventsStore()
const live = useLiveState()

const count = computed(() => {
  const n = events.newWhilePaused
  if (props.collapsed) return n > 99 ? '99+' : String(n)
  return `${n > 999 ? '999+' : n} new`
})
const toggle = () => {
  if (live.isUp) events.togglePause()
}
</script>

<template>
  <button
    type="button"
    class="live-control"
    :class="[`live-control--${live.state}`, { 'live-control--collapsed': collapsed }]"
    :aria-label="live.text"
    :aria-disabled="!live.isUp || undefined"
    :title="live.text"
    data-test="live-control"
    @click="toggle"
  >
    <span
      class="live-control__mark"
      aria-hidden="true"
    >
      <IconSvg
        v-if="live.state === 'paused'"
        name="pause"
        size="md"
      />
      <IconSvg
        v-else-if="live.state === 'lost'"
        name="plug-off"
        size="md"
      />
      <span
        v-else
        class="live-control__dot"
      />
    </span>
    <span
      v-if="!collapsed"
      class="live-control__label"
    >{{ live.label }}</span>
    <span
      v-if="live.state === 'paused' && events.newWhilePaused"
      class="live-control__count"
      data-test="live-count"
    >{{ count }}</span>
    <span
      v-else-if="live.isUp && !collapsed"
      class="live-control__do"
      aria-hidden="true"
    >
      {{ live.state === 'live' ? 'Pause' : 'Resume' }}
    </span>
  </button>
</template>

<style lang="scss" scoped>
.live-control {
  @apply relative flex flex-none items-center gap-3 w-full h-11 pl-[22px] pr-4;
  @apply text-sm font-medium text-left whitespace-nowrap;
  @apply text-gray-900 dark:text-gray-100;
  @apply border-t border-gray-200 dark:border-gray-800;
  @apply hover:bg-gray-200/70 dark:hover:bg-white/5;

  &:focus-visible {
    outline: 2px solid var(--f-focus);
    outline-offset: -2px;
  }

  &[aria-disabled] {
    cursor: default;
  }

  @media (max-width: 767px) {
    height: 52px;
  }
}

.live-control--paused {
  background: var(--pause-bg);
  box-shadow: inset 0 2px 0 var(--pause-line);
  color: var(--pause-text);
  font-weight: 600;

  &:hover {
    background: var(--pause-bg);
  }
}

.live-control--lost {
  @apply bg-rose-50 dark:bg-[var(--kit-err-bg,#3b1d2a)];

  box-shadow: inset 0 2px 0 var(--f-err);
  color: var(--f-err);

  &:hover {
    @apply bg-rose-50 dark:bg-[var(--kit-err-bg,#3b1d2a)];
  }
}

.live-control--collapsed {
  @apply justify-center px-0;
}

.live-control__mark {
  @apply grid flex-none place-items-center w-5 h-5;
}

.live-control__dot {
  @apply w-2.5 h-2.5 rounded-full bg-emerald-600 dark:bg-emerald-500;

  .live-control--reconnecting & {
    @apply w-3.5 h-3.5 bg-transparent;

    border: 2px solid var(--pause-line);
    border-right-color: transparent;
    animation: live-control-turn 1s linear infinite;

    @media (prefers-reduced-motion: reduce) {
      animation: none;
    }
  }
}

@keyframes live-control-turn {
  to {
    transform: rotate(1turn);
  }
}

.live-control__label {
  @apply flex-1;
}

.live-control__do {
  @apply text-xs font-normal opacity-0;

  .live-control:hover &,
  .live-control:focus-visible & {
    @apply opacity-100;
  }

  @media (hover: none), (max-width: 767px) {
    @apply opacity-100;
  }
}

.live-control__count {
  @apply px-1.5 rounded-full text-2xs font-mono font-semibold tabular-nums;

  line-height: 18px;
  background: var(--pause-text);
  color: var(--pause-bg);

  .live-control--collapsed & {
    @apply absolute px-1 text-[10px];

    top: 2px;
    left: 50%;
    margin-left: 4px;
    line-height: 15px;
  }
}
</style>
