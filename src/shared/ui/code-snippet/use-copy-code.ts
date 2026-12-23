import type { Ref } from 'vue'
import { onBeforeUnmount, ref, watch } from 'vue'
import { copyTextToClipboard } from '../../lib/clipboard'

// Copy of a code block: «copied» for two seconds; when the browser refuses,
// the shown code (when given) is selected, so Ctrl+C still works.
export const useCopyCode = (text: Ref<string>, codeEl?: Ref<HTMLElement | null>) => {
  const state = ref<'idle' | 'copied' | 'failed'>('idle')
  let timer: ReturnType<typeof setTimeout> | undefined

  const selectCode = () => {
    const selection = window.getSelection()
    if (!selection || !codeEl?.value) return
    const range = document.createRange()
    range.selectNodeContents(codeEl.value)
    selection.removeAllRanges()
    selection.addRange(range)
  }

  const reset = () => {
    clearTimeout(timer)
    state.value = 'idle'
  }

  const copy = async () => {
    clearTimeout(timer)
    try {
      await copyTextToClipboard(text.value)
      state.value = 'copied'
      timer = setTimeout(reset, 2000)
    } catch {
      state.value = 'failed'
      selectCode()
    }
  }

  watch(text, reset)
  onBeforeUnmount(() => clearTimeout(timer))

  return { state, copy }
}
