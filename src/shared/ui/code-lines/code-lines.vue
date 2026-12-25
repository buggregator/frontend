<script lang="ts" setup>
import { computed, toRef } from 'vue'
import { markHtml, useHighlightLines } from '../../lib/highlight'
import type { CodeLine } from './types'

// Source around a line of a stack frame: numbers, the active line, the same
// highlighting as CodeSnippet.
type Props = {
  lines: CodeLine[]
  language: string
  // The number of the line to stand out.
  active?: number
}

const props = withDefaults(defineProps<Props>(), { active: undefined })

const emit = defineEmits<{
  'mark-enter': [mark: { line: number; index: number; el: HTMLElement }]
  'mark-leave': []
}>()

const html = useHighlightLines(
  computed(() => props.lines.map((line) => line.text)),
  toRef(props, 'language')
)
const rows = computed(() =>
  props.lines.map((line, i) => ({
    number: line.number,
    html: markHtml(html.value[i] ?? '', line.marks ?? [])
  }))
)

const markOf = (event: MouseEvent) =>
  (event.target as HTMLElement).closest<HTMLElement>('[data-mark]')

const enter = (event: MouseEvent, line: number) => {
  const el = markOf(event)
  if (el) emit('mark-enter', { line, index: Number(el.dataset.mark), el })
}
const leave = (event: MouseEvent) => {
  if (markOf(event)) emit('mark-leave')
}
</script>

<template>
  <div class="code-lines code-theme">
    <div
      v-for="(row, i) in rows"
      :key="i"
      class="code-lines__line"
      :class="{ 'code-lines__line--active': row.number === active }"
    >
      <span class="code-lines__number">{{ row.number }}</span>
      <!-- eslint-disable vue/no-v-html -- escaped or highlighted by highlight.js -->
      <pre
        class="code-lines__text"
        @mouseover="enter($event, i)"
        @mouseout="leave"
        v-html="row.html"
      />
      <!-- eslint-enable vue/no-v-html -->
    </div>
  </div>
</template>

<style lang="scss" scoped>
.code-lines {
  @apply overflow-x-auto font-mono;

  // Every line is as wide as the longest: the mark of the active one goes on
  // to the end when the code is scrolled aside.
  display: grid;
  grid-template-columns: minmax(max-content, 1fr);
  padding: 8px 0;
  background: var(--code-bg);
  color: var(--code-text);
  font-size: 12.5px;
  font-variant-ligatures: none;
  line-height: 20px;
}

.code-lines__line {
  @apply flex;

  padding-right: 14px;
}

// The line that broke.
.code-lines__line--active {
  background: var(--look);

  .code-lines__number {
    color: var(--on-look);
    font-weight: 500;
  }
}

.code-lines__number {
  @apply select-none flex-shrink-0 text-right;

  width: 46px;
  padding-right: 14px;
  color: var(--text-3);
}

.code-lines__text {
  @apply flex-1;

  :deep(.code-mark) {
    @apply cursor-default hover:bg-amber-500/20;
    border-bottom: 1px dashed theme('colors.amber.300');
  }
}
</style>
