<script lang="ts" setup>
import isString from 'lodash.isstring'
import { computed, ref, toRef, useId } from 'vue'
import { markHtml, useHighlight, type CodeRange } from '../../lib/highlight'
import { useEdgeFades } from '../../lib/use-edge-fades'
import { IconSvg } from '../icon-svg'
import { useCopyCode } from './use-copy-code'

// The one block for code, configs and commands.
type Props = {
  code?: string | Record<string, unknown> | Array<unknown> | null
  language?: string
  // The file (or place) the code belongs to: a bar above it, with Copy in it.
  title?: string
  // Parts of the text to underline, e.g. values filled in from the server.
  marks?: CodeRange[]
  // false hides the Copy button, e.g. when only a part of the value is shown.
  copyable?: boolean
  // CSS length; long code scrolls inside the snippet instead of growing the page.
  maxHeight?: string
  // Long lines wrap instead of scrolling sideways: for payloads and prose, e.g.
  // minified markup. Never for code, configs or commands meant for copying.
  wrap?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  language: 'plaintext',
  code: '',
  title: '',
  marks: () => [],
  copyable: true,
  maxHeight: undefined,
  wrap: false
})

// Inline styles: no new rules in the first-load CSS.
const codeStyle = computed(() => {
  const style: Record<string, string> = {}
  if (props.maxHeight) Object.assign(style, { maxHeight: props.maxHeight, overflow: 'auto' })
  if (props.wrap) Object.assign(style, { whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' })
  return Object.keys(style).length ? style : undefined
})

const normalizedCode = computed(() =>
  !isString(props.code) ? JSON.stringify(props.code, null, ' ') : props.code
)

// highlight.js loads with the first snippet (#6841): plain text until then.
const { html, className } = useHighlight(normalizedCode, toRef(props, 'language'))
const shownHtml = computed(() => markHtml(html.value, props.marks))

// The <code> scrolls sideways and takes the focus, so the arrow keys scroll it.
const codeEl = ref<HTMLElement | null>(null)
const { fadeStyle } = useEdgeFades(codeEl, shownHtml)
const { state, copy } = useCopyCode(normalizedCode, codeEl)
const failId = useId()

const COPY = {
  idle: { icon: 'copy', text: 'Copy' },
  copied: { icon: 'check', text: 'Copied' },
  failed: { icon: 'alert', text: 'Copy failed' }
} as const
</script>

<template>
  <div
    class="code-snippet code-theme"
    :class="{ 'code-snippet--titled': title }"
  >
    <div
      v-if="title || copyable"
      class="code-snippet__bar"
    >
      <span
        v-if="title"
        class="code-snippet__title"
      >{{ title }}</span>
      <button
        v-if="copyable"
        type="button"
        class="code-snippet__copy"
        :class="`code-snippet__copy--${state}`"
        :aria-label="title ? undefined : `${COPY[state].text} code`"
        :aria-describedby="state === 'failed' ? failId : undefined"
        @click.stop="copy"
      >
        <IconSvg
          :name="COPY[state].icon"
          size="xs"
        />
        <span class="code-snippet__copy-text">{{ COPY[state].text }}</span>
      </button>
    </div>

    <!-- eslint-disable vue/no-v-html -- escaped or highlighted by highlight.js; the markup @highlightjs/vue-plugin rendered -->
    <pre :style="codeStyle"><code
      ref="codeEl"
      :class="className"
      :style="[{ outlineOffset: '-2px' }, fadeStyle]"
      tabindex="0"
      v-html="shownHtml"
    /></pre>
    <!-- eslint-enable vue/no-v-html -->

    <span
      class="sr-only"
      aria-live="polite"
    >{{
      state === 'copied' ? 'Copied to clipboard' : ''
    }}</span>
    <p
      v-if="state === 'failed'"
      :id="failId"
      class="code-snippet__note"
    >
      The browser blocked the clipboard. The text is selected: press Ctrl+C (⌘C on Mac).
    </p>
  </div>
</template>

<style lang="scss" scoped>
.code-snippet {
  @apply relative rounded overflow-hidden;
  @apply bg-gray-50 dark:bg-gray-900;
  @apply border border-gray-200 dark:border-gray-700;

  :deep(pre) {
    @apply m-0;
  }

  :deep(code.hljs) {
    @apply text-gray-700 dark:text-gray-300;
    @apply p-4 text-xs leading-relaxed;
    background: inherit !important;
    // JetBrains Mono would turn -> and // into arrows.
    font-variant-ligatures: none;
  }

  :deep(.code-mark) {
    @apply font-semibold underline decoration-dotted underline-offset-[3px];
  }
}

/* highlight.js ships one theme (github-dark); on a light background its token
   colors fall to 1.9-3:1. These are GitHub Light's token colors (4.6:1 and up
   on gray-50), for every element with the class `code-theme`. One line per selector:
   code-theme.spec.ts reads them so. */
/* prettier-ignore */
:global(html:not(.dark) .code-theme :is(.hljs-keyword, .hljs-doctag, .hljs-template-tag, .hljs-template-variable, .hljs-type, .hljs-meta .hljs-keyword, .hljs-variable.language_)) {
  color: #cf222e;
}

/* prettier-ignore */
:global(html:not(.dark) .code-theme :is(.hljs-title, .hljs-title.class_, .hljs-title.function_)) {
  color: #8250df;
}

/* prettier-ignore */
:global(html:not(.dark) .code-theme :is(.hljs-attr, .hljs-attribute, .hljs-literal, .hljs-meta, .hljs-number, .hljs-operator, .hljs-variable, .hljs-selector-attr, .hljs-selector-class, .hljs-selector-id, .hljs-section)) {
  color: #0550ae;
}

/* prettier-ignore */
:global(html:not(.dark) .code-theme :is(.hljs-regexp, .hljs-string, .hljs-meta .hljs-string)) {
  color: #0a3069;
}

/* prettier-ignore */
:global(html:not(.dark) .code-theme :is(.hljs-built_in, .hljs-symbol, .hljs-bullet)) {
  color: #953800;
}

/* prettier-ignore */
:global(html:not(.dark) .code-theme :is(.hljs-comment, .hljs-code, .hljs-formula)) {
  color: #57606a;
}

/* prettier-ignore */
:global(html:not(.dark) .code-theme :is(.hljs-name, .hljs-quote, .hljs-selector-tag, .hljs-selector-pseudo)) {
  color: #116329;
}

/* Plain text inside a token, e.g. the {…} of a template string. */
/* prettier-ignore */
:global(html:not(.dark) .code-theme :is(.hljs-subst, .hljs-emphasis, .hljs-strong)) {
  @apply text-gray-700;
}

.code-snippet__bar {
  @apply absolute z-10 top-2 right-2;

  .code-snippet--titled & {
    @apply static flex items-center justify-between gap-2 h-8 pl-4 pr-2 max-sm:h-11;
    @apply border-b border-gray-200 dark:border-gray-700;
  }
}

.code-snippet__title {
  @apply font-mono text-xs text-gray-600 dark:text-gray-400 truncate;
}

.code-snippet__copy {
  @apply flex items-center gap-1 flex-shrink-0 px-1.5 py-0.5 max-sm:py-2 rounded text-2xs font-medium;
  @apply bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-300;
  @apply hover:text-gray-900 dark:hover:text-white;
  @apply focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500;
  @apply transition-all duration-150;

  .code-snippet--titled & {
    @apply bg-transparent hover:bg-gray-200 dark:bg-transparent dark:hover:bg-gray-700;
  }
}

/* Without a bar the button lies over the code: it shows on hover and focus,
   and always where nothing can hover. */
@media (hover: hover) {
  .code-snippet:not(.code-snippet--titled, :hover) .code-snippet__copy--idle:not(:focus-visible) {
    @apply opacity-0;
  }
}

.code-snippet__copy--copied {
  @apply text-green-700 dark:text-green-400;
}

.code-snippet__copy--failed,
.code-snippet__note {
  @apply text-amber-700 dark:text-amber-400;
}

.code-snippet__note {
  @apply m-0 px-4 pb-3 text-xs;
}

.code-snippet:not(.code-snippet--titled) .code-snippet__copy-text {
  @apply max-sm:hidden;
}
</style>
