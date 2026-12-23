<script lang="ts" setup>
import { ref } from 'vue'
import { IconSvg } from '@/shared/ui'
import { GenaiLabel } from '../genai-label'

// A long text that is rarely read (system prompt, reasoning): one line until
// it is opened.
defineProps<{ label: string; text: string }>()

const isOpen = ref(false)
</script>

<template>
  <button
    type="button"
    class="fold-text"
    :class="{ 'fold-text--open': isOpen }"
    :aria-expanded="isOpen"
    @click="isOpen = !isOpen"
  >
    <IconSvg
      name="chevron-right"
      size="xs"
      class="fold-text__chevron"
    />
    <GenaiLabel>{{ label }}</GenaiLabel>
    <span class="fold-text__text">{{ text }}</span>
  </button>
</template>

<style lang="scss" scoped>
@use '../genai' as g;

.fold-text {
  @include g.focus;

  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  min-height: 32px;
  padding: 6px 10px;
  border: 1px solid var(--g-line);
  border-radius: 6px;
  color: var(--g-muted);
  font-size: 12px;
  text-align: left;

  &:hover {
    background: var(--g-hover);
  }

  @media (max-width: 767px) {
    min-height: 44px;
  }
}

.fold-text__chevron {
  @include g.chevron;
}

.fold-text__text {
  @include g.ellipsis;

  flex: 1;
}

.fold-text--open {
  align-items: flex-start;
  user-select: text;

  .fold-text__chevron {
    margin-top: 3px;
    transform: rotate(90deg);
  }

  .fold-text__text {
    color: var(--g-text);
    font-size: 13px;
    overflow-wrap: anywhere;
    white-space: pre-wrap;
  }
}
</style>
