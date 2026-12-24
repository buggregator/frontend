<script lang="ts" setup>
import { computed } from 'vue'
import { IconSvg, type IconName } from '@/shared/ui'
import type { XdebugSessionState } from '../../types'

const props = defineProps<{ state: XdebugSessionState | 'stepping' | 'stepping-here' | 'released' | 'finished' }>()

// Always icon + word: the state never reads by colour alone.
const view = computed((): { label: string; icon: IconName | null; tone: string; title: string } => {
  switch (props.state) {
    case 'break':
      return { label: 'Paused', icon: 'pause', tone: 'paused', title: 'Paused at a breakpoint' }
    case 'running':
      return { label: 'Running', icon: 'play', tone: 'running', title: 'The script is running' }
    case 'starting':
      return { label: 'Starting', icon: 'play', tone: 'running', title: 'Waiting for the first pause' }
    case 'stepping':
      return { label: 'Stepping in IDE…', icon: null, tone: 'running', title: 'The IDE sent a step; waiting for the next pause' }
    case 'stepping-here':
      return { label: 'Running…', icon: null, tone: 'running', title: 'Running to the next breakpoint' }
    case 'released':
      return { label: 'Released', icon: 'clock', tone: 'off', title: 'Released: the script ran on without pausing again' }
    case 'finished':
      return { label: 'Finished', icon: 'check', tone: 'off', title: 'The script ran to the end' }
    case 'stopping':
      return { label: 'Stopping', icon: 'stop', tone: 'off', title: 'The script is finishing' }
    case 'stopped':
      return { label: 'Stopped', icon: 'stop', tone: 'off', title: 'The session has ended' }
    default:
      return { label: 'Detached', icon: 'stop', tone: 'off', title: 'The script ran on without debugging' }
  }
})
</script>

<template>
  <span
    class="xdebug-state"
    :class="`xdebug-state--${view.tone}`"
    :title="view.title"
  >
    <span
      v-if="!view.icon"
      class="xdebug-state__spin"
      aria-hidden="true"
    />
    <IconSvg
      v-else
      :name="view.icon"
      size="xs"
      class="xdebug-state__icon"
    />
    {{ view.label }}
  </span>
</template>

<style lang="scss" scoped>
.xdebug-state {
  @apply inline-flex items-center gap-1 px-1.5 text-2xs whitespace-nowrap;
  // 1.35rem: a line of 1.1rem and 2 px over and under it.
  height: var(--tag-h, 1.35rem);
  font-size: var(--tag-size, 0.7rem);
  font-weight: var(--tag-weight, 700);
  border-radius: var(--tag-r, 9999px);
}

.xdebug-state__icon {
  @apply w-2.5 h-2.5;
}

.xdebug-state--paused {
  @apply text-amber-700 bg-amber-50 dark:text-amber-400 dark:bg-amber-500/10;
}

.xdebug-state--running {
  @apply text-green-700 bg-green-50 dark:text-green-400 dark:bg-green-500/10;
}

.xdebug-state--off {
  @apply text-gray-600 bg-gray-100 dark:text-gray-300 dark:bg-gray-700;
}

.xdebug-state__spin {
  @apply inline-block w-2 h-2 rounded-full border-[1.5px] border-current border-r-transparent animate-spin;

  @media (prefers-reduced-motion: reduce) {
    @apply animate-none border-r-current opacity-60;
  }
}
</style>
