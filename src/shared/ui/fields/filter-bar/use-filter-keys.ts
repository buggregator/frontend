import { onBeforeUnmount, onMounted, type Ref } from 'vue'
import { usePane } from '../../../lib/shell'
import { shortcutFor } from '../../../lib/shortcuts'
import { hasCommandModifier, isModalOpen, isTextFieldFocused } from '../../../lib/use-keyboard-nav'
import { useSettingsStore } from '../../../stores'

// The keys of a filter bar, from the shortcut registry (group «filters»):
// Shift F the first filter, Shift R reset; inside the bar ← → between the
// filters and Delete to reset the focused one.
export const useFilterKeys = (
  line: Ref<HTMLElement | null>,
  actions: { reset: () => void; clear: (id: string) => void }
) => {
  const settings = useSettingsStore()
  const pane = usePane()
  const controls = () =>
    Array.from(line.value?.querySelectorAll<HTMLElement>('[data-filter] button:not([disabled])') ?? [])

  const onPageKey = (e: KeyboardEvent) => {
    if (!settings.isSingleKeyShortcutsEnabled || !e.shiftKey || hasCommandModifier(e)) return
    if (isTextFieldFocused() || isModalOpen() || pane?.ownsKey(e) === false) return
    const id = shortcutFor('filters', e.key)
    if (id === 'filters-first') controls()[0]?.focus()
    else if (id === 'filters-reset') actions.reset()
    else return
    e.preventDefault()
  }

  const onBarKey = (e: KeyboardEvent) => {
    if (hasCommandModifier(e) || isTextFieldFocused()) return
    const at = controls().indexOf(document.activeElement as HTMLElement)
    if (at < 0) return
    if (e.key === 'ArrowRight') controls()[at + 1]?.focus()
    else if (e.key === 'ArrowLeft') controls()[at - 1]?.focus()
    else if (e.key === 'Delete') {
      const filter = controls()[at].closest<HTMLElement>('[data-filter]')
      const id = filter?.dataset.filter
      // The × goes away with the value: the focus moves to its field.
      if (controls()[at].matches('[data-test="picker-field-clear"]')) {
        filter?.querySelector('button')?.focus()
      }
      if (id) actions.clear(id)
    } else return
    e.preventDefault()
  }

  onMounted(() => document.addEventListener('keydown', onPageKey))
  onBeforeUnmount(() => document.removeEventListener('keydown', onPageKey))

  return { onBarKey }
}
