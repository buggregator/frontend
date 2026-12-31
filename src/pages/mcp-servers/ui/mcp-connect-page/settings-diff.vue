<script lang="ts" setup>
import { IconSvg } from '@/shared/ui'

// A few lines of a settings file: what goes and what comes in its place.
export type DiffLine = { text: string; is?: 'was' | 'now' }
defineProps<{ lines: DiffLine[]; label: string }>()
</script>

<template>
  <div
    class="settings-diff"
    role="group"
    :aria-label="label"
    tabindex="0"
  >
    <div
      v-for="(line, i) in lines"
      :key="i"
      class="settings-diff__line"
      :class="line.is && `settings-diff__line--${line.is}`"
    >
      <span class="settings-diff__sign"><IconSvg
        v-if="line.is"
        :name="line.is === 'was' ? 'minus' : 'plus'"
        size="xs"
      /></span>
      <span
        v-if="line.is"
        class="sr-only"
      >{{ line.is === 'was' ? 'Remove:' : 'Add:' }}</span>
      <code>{{ line.text }}</code>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.settings-diff {
  padding: 6px 0;
  background: var(--code-bg);

  &:focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: -2px;
  }
}

.settings-diff__line {
  display: flex;
  gap: 8px;
  align-items: center;
  min-height: 26px;
  padding-right: 14px;
  color: var(--text);

  code {
    @apply font-mono;

    font-size: 12.5px;
    line-height: 22px;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
}

.settings-diff__sign {
  display: grid;
  flex: none;
  place-items: center;
  width: 26px;
}

.settings-diff__line--was {
  background: var(--err-bg);
  color: var(--err);
}

.settings-diff__line--now {
  background: var(--ok-bg);
  color: var(--ok);
}
</style>
