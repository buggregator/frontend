<script lang="ts" setup>
import { computed, toRef } from 'vue'
import { markHtml, useHighlightLines } from '../../lib/highlight'
import type { CodeLine } from './types'

// Source around a line of a stack frame: numbers, the active line, the same
// highlighting as CodeSnippet. Dark in both themes.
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
  <div class="code-lines">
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
  @apply bg-gray-900 p-2 overflow-x-auto font-mono text-xs;
  font-variant-ligatures: none;
}

.code-lines__line {
  @apply flex min-w-max text-gray-300;
}

.code-lines__line--active {
  @apply bg-blue-900/50 text-gray-100;
}

.code-lines__number {
  @apply w-10 text-right pr-3 select-none flex-shrink-0;
  // Dark in both themes; the class of this shade is for text on a light ground in the light one.
  color: theme('colors.gray.400');
}

.code-lines__text {
  @apply flex-1;

  :deep(.code-mark) {
    @apply cursor-default hover:bg-amber-500/20;
    border-bottom: 1px dashed theme('colors.amber.300');
  }
}
</style>
