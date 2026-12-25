import { useEventListener } from '@vueuse/core'
import type { Ref } from 'vue'
import { useSettingsStore } from '../../stores'
import { usePane } from '../shell'
import { shortcutFor } from '../shortcuts'
import { wayBack } from '../use-came-from'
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
  // Back from the page of a row: from that row, until a click or the focus is in the list.
  let [cameFrom] = wayBack()
  useEventListener(
    document,
    ['pointerdown', 'focusin'],
    (e: Event) => {
      if (root.value?.contains(e.target as Node)) cameFrom = ''
    },
    { capture: true }
  )

  useEventListener(document, 'keydown', (e: KeyboardEvent) => {
    if (e.defaultPrevented || !settings.isSingleKeyShortcutsEnabled) return
    if (hasCommandModifier(e) || isTextFieldFocused() || isModalOpen()) return
    const id = shortcutFor('event-list', e.key)
    if ((id !== 'list-next' && id !== 'list-prev') || pane?.ownsKey(e) === false) return

    const all = Array.from(root.value?.querySelectorAll<HTMLElement>(rows) ?? [])
    if (!all.length) return
    e.preventDefault()
    const focused = all.indexOf(document.activeElement as HTMLElement)
    // The focus is elsewhere (in the preview): from the row that is picked.
    const picked = all.findIndex((row) => row.getAttribute('aria-current') === 'true')
    const opened = cameFrom ? all.findIndex((row) => row.getAttribute('href') === cameFrom) : -1
    const at = [focused, opened, picked].find((i) => i >= 0) ?? -1
    // No row yet: the first one in sight, not under a head that stays.
    const isInSight = (row: HTMLElement) => {
      const { left, top, width, height } = row.getBoundingClientRect()
      const seen = document.elementFromPoint?.(left + width / 2, top + height / 2)
      return seen ? row.contains(seen) : top >= 0
    }
    const first = Math.max(0, all.findIndex(isInSight))
    const by = id === 'list-next' ? 1 : -1
    const row = all[at < 0 ? first : Math.max(0, Math.min(all.length - 1, at + by))]
    row.focus()
    onMove?.(row)
  })
}
