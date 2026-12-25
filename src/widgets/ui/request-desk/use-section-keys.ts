import { useEventListener } from '@vueuse/core'
import type { PaneName } from '@/shared/lib/shell'
import { shortcutFor } from '@/shared/lib/shortcuts'
import { hasCommandModifier, isModalOpen, isTextFieldFocused } from '@/shared/lib/use-keyboard-nav'
import { useSettingsStore } from '@/shared/stores'
import { useHeaderToolbarId } from '@/shared/ui'

/**
 * `[` and `]` go through the second line of the open event from anywhere: the
 * sections of its request, or, for an event alone, its own tabs.
 */
export const useSectionKeys = (pane?: PaneName) => {
  if (pane === 'list') return
  const settings = useSettingsStore()
  const toolbar = useHeaderToolbarId()
  useEventListener(document, 'keydown', (e: KeyboardEvent) => {
    // «[» is AltGr with a digit on many keyboards.
    if (e.defaultPrevented || (hasCommandModifier(e) && !e.getModifierState('AltGraph'))) return
    if (!settings.isSingleKeyShortcutsEnabled || isTextFieldFocused() || isModalOpen()) return
    const id = shortcutFor('stream', e.key)
    if (id !== 'section-next' && id !== 'section-prev') return
    const tabs = [...document.querySelectorAll<HTMLElement>(`#${toolbar} [role="tab"]:not([aria-disabled="true"])`)]
    const at = tabs.findIndex((tab) => tab.getAttribute('aria-selected') === 'true')
    const next = tabs[at + (id === 'section-next' ? 1 : -1)]
    e.preventDefault()
    next?.click()
  })
}
