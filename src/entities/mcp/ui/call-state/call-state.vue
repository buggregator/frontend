<script lang="ts" setup>
import { computed } from 'vue'
import { IconSvg } from '@/shared/ui'
import { callState } from '../../lib/call-words'
import type { McpCall } from '../../types'

// How a call ended, or what it waits for: always a word, never a colour alone.
const props = defineProps<{ call: Pick<McpCall, 'state' | 'error' | 'progress'> }>()

const word = computed(() => callState(props.call))
</script>

<template>
  <span
    class="call-state"
    :class="`call-state--${word.tone}`"
  ><IconSvg
    :name="word.icon"
    size="xs"
  />{{ word.text }}</span>
</template>

<style lang="scss" scoped>
.call-state {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 12.5px;
  font-weight: 500;
  white-space: nowrap;
}

.call-state--ok {
  color: var(--ok);
}

.call-state--warn {
  color: var(--warn);
}

.call-state--err {
  color: var(--err);
}

.call-state--info {
  color: var(--link);
}
</style>
