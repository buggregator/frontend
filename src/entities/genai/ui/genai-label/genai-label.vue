<script lang="ts" setup>
import { IconSvg } from '@/shared/ui'

// A small label. A tool carries its icon, an error its word: the colour alone
// never says it.
type Props = { tone?: 'plain' | 'error' | 'warn' | 'tool' | 'new' }

withDefaults(defineProps<Props>(), { tone: 'plain' })
</script>

<template>
  <span
    class="genai-label"
    :class="`genai-label--${tone}`"
  >
    <IconSvg
      v-if="tone === 'tool'"
      name="tool"
      size="xs"
    />
    <slot />
  </span>
</template>

<style lang="scss" scoped>
@use '../genai' as g;

.genai-label {
  @include g.tokens;
  @include g.mono(11.5px);

  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 4px;
  height: 18px;
  padding: 0 6px;
  border-radius: 5px;
  background: var(--field);
  color: var(--text-2);
  font-weight: 500;
  white-space: nowrap;
}

.genai-label--error {
  background: var(--err-bg);
  color: var(--err);
}

.genai-label--warn {
  background: var(--warn-bg);
  color: var(--warn);
}

.genai-label--new {
  background: rgb(var(--blue-600));
  color: #fff;
}
</style>
