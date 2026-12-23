<script lang="ts" setup>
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
    <svg
      v-if="tone === 'error' || tone === 'tool'"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      stroke-width="1.5"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path
        v-if="tone === 'error'"
        d="M8 1.8 15 14H1zM8 6.2v3.6M8 11.6v.2"
      />
      <path
        v-else
        d="M10.2 2.2a3.3 3.3 0 0 0-3.9 4.3L2.2 10.6a1.3 1.3 0 0 0 1.8 1.8l4.1-4.1a3.3 3.3 0 0 0 4.3-3.9L10.6 6.2 9 5.6 8.4 4z"
      />
    </svg>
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

  svg {
    width: 11px;
    height: 11px;
  }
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
