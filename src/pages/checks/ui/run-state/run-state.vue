<script lang="ts" setup>
import { computed } from 'vue'
import { IconSvg, type IconName } from '@/shared/ui'
import { runTone, shortResult } from '../../lib'
import type { Run, RunTone } from '../../types'

// The result of a run in a word: an icon and a colour, and always the word.
const props = defineProps<{ run: Run }>()
const ICONS: Record<RunTone, IconName> = { bad: 'error', warn: 'alert', ok: 'check', none: 'dot' }
const tone = computed(() => runTone(props.run))
</script>

<template>
  <span
    class="run-state"
    :class="`run-state--${tone}`"
  >
    <IconSvg
      :name="ICONS[tone]"
      size="xs"
    />
    <span class="run-state__text">{{ shortResult(run) }}</span>
  </span>
</template>

<style lang="scss" scoped>
.run-state {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
  max-width: 100%;
  font-size: 12.5px;
  font-weight: 600;
}

.run-state__text {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.run-state--bad {
  color: var(--err);
}

.run-state--warn {
  color: var(--warn);
}

.run-state--ok {
  color: var(--ok);
}

.run-state--none {
  color: var(--text-2);
}
</style>
