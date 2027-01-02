<script lang="ts" setup>
import { IconSvg } from '../icon-svg'
import type { DiffLine } from './types'

// Lines of a text: what goes and what comes in its place. What can be done with
// a line stands at its end, in the slot.
type Props = {
  lines: DiffLine[]
  label: string
  // What a screen reader says before a line that goes, and one that comes.
  words?: [string, string]
}
withDefaults(defineProps<Props>(), { words: () => ['Remove:', 'Add:'] })
</script>

<template>
  <div
    class="diff-lines"
    role="group"
    :aria-label="label"
    tabindex="0"
  >
    <div
      v-for="(line, i) in lines"
      :key="i"
      class="diff-lines__line"
      :class="line.is && `diff-lines__line--${line.is}`"
    >
      <span class="diff-lines__sign"><IconSvg
        v-if="line.is"
        :name="line.is === 'was' ? 'minus' : 'plus'"
        size="xs"
      /></span>
      <span
        v-if="line.is"
        class="sr-only"
      >{{ line.is === 'was' ? words[0] : words[1] }}</span>
      <code>{{ line.text }}</code>
      <span class="diff-lines__end"><slot :index="i" /></span>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.diff-lines {
  padding: 6px 0;
  background: var(--code-bg);

  &:focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: -2px;
  }
}

.diff-lines__line {
  display: flex;
  gap: 8px;
  align-items: center;
  min-height: 26px;
  padding-right: 14px;
  color: var(--text);

  @media (max-width: 767px) {
    min-height: 34px;
  }

  code {
    @apply font-mono;

    font-size: 12.5px;
    line-height: 22px;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
}

.diff-lines__end {
  flex: none;
  margin-left: auto;

  &:empty {
    display: none;
  }
}

.diff-lines__sign {
  display: grid;
  flex: none;
  place-items: center;
  width: 26px;
}

.diff-lines__line--was {
  background: var(--err-bg);
  color: var(--err);
}

.diff-lines__line--now {
  background: var(--ok-bg);
  color: var(--ok);
}
</style>
