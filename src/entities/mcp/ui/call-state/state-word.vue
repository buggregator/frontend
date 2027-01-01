<script lang="ts" setup>
import { IconSvg, type IconName } from '@/shared/ui'

// A state in a word with its icon: never a colour alone.
defineProps<{ word: { tone: 'ok' | 'err' | 'warn' | 'info'; icon: IconName; text: string } }>()
</script>

<template>
  <span
    class="state-word"
    :class="`state-word--${word.tone}`"
  ><IconSvg
    :name="word.icon"
    size="xs"
  />{{ word.text }}</span>
</template>

<style lang="scss" scoped>
.state-word {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 12.5px;
  font-weight: 500;
  white-space: nowrap;
}

.state-word--ok {
  color: var(--ok);
}

.state-word--warn {
  color: var(--warn);
}

.state-word--err {
  color: var(--err);
}

.state-word--info {
  color: var(--link);
}
</style>
