import type { Ref } from 'vue'
import { computed, ref, shallowRef, watch } from 'vue'
import { splitHtmlLines } from './markup'

type Highlighter = typeof import('./highlighter')

// highlight.js is not in the first load (#6841): the first snippet loads it.
// Until then (and for a language it never learns) the code shows as plain,
// escaped text in the same box.
const engine = shallowRef<Highlighter | null>(null)
let loading: Promise<Highlighter> | null = null
const loadEngine = () =>
  (loading ??= import('./highlighter').then((mod) => {
    engine.value = mod
    return mod
  }))

// Bumped when more languages are registered, so every snippet re-checks.
const registered = ref(0)

export const escapeHtml = (code: string): string =>
  code
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')

// Longer code stays plain: highlighting blocks the page, and a captured body
// may be megabytes long.
export const MAX_HIGHLIGHTED = 200_000

const lineBreaks = (text: string): number => text.split('\n').length

// Loads what `language` needs; `toHtml` gives the highlighted (or, until
// then, the escaped) HTML of a piece of code.
const useEngine = (language: Ref<string>) => {
  watch(
    language,
    (name) => {
      loadEngine()
        .then((mod) => {
          if (name && !mod.knows(name)) {
            return mod.loadCommonLanguages().then(() => {
              registered.value += 1
            })
          }
          return undefined
        })
        .catch(() => {
          // Offline or a failed chunk: the snippet stays plain text.
        })
    },
    { immediate: true }
  )

  // The language to highlight with: the asked one once highlight.js knows
  // it, plain text before that or if it never does.
  const active = computed(() => {
    void registered.value
    const mod = engine.value
    return mod && mod.knows(language.value) ? language.value : 'plaintext'
  })

  const toHtml = (code: string): string => {
    const mod = engine.value
    if (!mod || code.length > MAX_HIGHLIGHTED) return escapeHtml(code)
    const html = mod.highlight(code, active.value)
    // For broken CSS highlight.js 11 may add a line break: the text shown
    // must stay the text given, line for line.
    return lineBreaks(html) === lineBreaks(code) ? html : escapeHtml(code)
  }

  return { active, toHtml }
}

// The highlighted HTML of `code` in `language`, and the class for its
// <code> element (`hljs <language>`, as @highlightjs/vue-plugin rendered it).
export const useHighlight = (code: Ref<string>, language: Ref<string>) => {
  const { active, toHtml } = useEngine(language)
  const html = computed(() => toHtml(code.value))
  const className = computed(() => `hljs ${active.value}`)

  return { active, html, className }
}

// The same for source shown line by line (a stack frame, the debugger): the
// lines are highlighted as one text, so a comment over several lines keeps
// its colour. Gives one HTML string per line.
export const useHighlightLines = (lines: Ref<string[]>, language: Ref<string>) => {
  const { toHtml } = useEngine(language)
  // Some SDKs send a line with its line break.
  return computed(() =>
    splitHtmlLines(toHtml(lines.value.map((line) => line.replace(/[\r\n]+/g, '')).join('\n')))
  )
}
