<script lang="ts" setup>
import { IconSvg } from '@/shared/ui'

// A small bordered label. Errors and tools carry an icon and their word: the
// colour alone never says it.
type Props = { tone?: 'plain' | 'error' | 'warn' | 'tool' | 'new' }

withDefaults(defineProps<Props>(), { tone: 'plain' })
</script>

<template>
  <span
    class="genai-label"
    :class="`genai-label--${tone}`"
  >
    <IconSvg
      v-if="tone === 'error' || tone === 'tool'"
      :name="tone === 'error' ? 'alert' : 'tool'"
      size="xs"
    />
    <slot />
  </span>
</template>

<style lang="scss" scoped>
@use '../genai' as g;

.genai-label {
  @include g.tokens;
  @include g.mono(11px);

  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 4px;
  height: 18px;
  padding: 0 5px;
  border: 1px solid var(--g-line-2);
  border-radius: 3px;
  color: var(--g-muted);
  font-weight: 500;
  white-space: nowrap;
}

.genai-label--error {
  border-color: var(--g-err-line);
  background: var(--g-err-bg);
  color: var(--g-err);
}

.genai-label--warn {
  border-color: var(--g-warn-line);
  background: var(--g-warn-bg);
  color: var(--g-warn);
}

.genai-label--tool {
  color: var(--g-text);
}

.genai-label--new {
  border-color: #2563eb;
  background: #2563eb;
  color: #fff;
}
</style>
