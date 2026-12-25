import { useEventListener } from '@vueuse/core'
import type { Ref } from 'vue'
import { useSettingsStore } from '../../stores'
import { usePane } from '../shell'
import { shortcutFor } from '../shortcuts'
import { hasCommandModifier, isModalOpen, isTextFieldFocused } from '../use-keyboard-nav'

/**
 * J and K (↓ ↑) along the rows of a list that is no list of events: traces,
 * log lines. The row takes the focus, so Enter does what it does by itself.
 * `rows`: a selector of what takes the focus in a row. In Desk the shell moves
 * along its list.
 */
export const useRowKeys = (
  root: Ref<HTMLElement | null | undefined>,
  rows: string,
  onMove?: (row: HTMLElement) => void
) => {
  const settings = useSettingsStore()
  const pane = usePane()

  useEventListener(document, 'keydown', (e: KeyboardEvent) => {
    if (e.defaultPrevented || !settings.isSingleKeyShortcutsEnabled) return
    if (hasCommandModifier(e) || isTextFieldFocused() || isModalOpen()) return
    const id = shortcutFor('event-list', e.key)
    if ((id !== 'list-next' && id !== 'list-prev') || pane?.ownsKey(e) === false) return

    const all = Array.from(root.value?.querySelectorAll<HTMLElement>(rows) ?? [])
    if (!all.length) return
    e.preventDefault()
    const at = all.findIndex((row) => row === document.activeElement)
    // No row yet: the first one in sight.
    const top = root.value!.getBoundingClientRect().top
    const first = Math.max(0, all.findIndex((row) => row.getBoundingClientRect().bottom > Math.max(0, top)))
    const by = id === 'list-next' ? 1 : -1
    const row = all[at < 0 ? first : Math.max(0, Math.min(all.length - 1, at + by))]
    row.focus()
    onMove?.(row)
  })
}
