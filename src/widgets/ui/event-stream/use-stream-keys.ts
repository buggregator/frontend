import { onBeforeUnmount, onMounted } from 'vue'
import { mountedStreams, shortcutFor } from '@/shared/lib/shortcuts'
import { hasCommandModifier, isModalOpen, isTextFieldFocused } from '@/shared/lib/use-keyboard-nav'
import { useSettingsStore } from '@/shared/stores'

type Actions = { nextError: () => void; showNew: () => void; toggleWide: () => void }

/** The keys only a stream has; moving along it is `useKeyboardNav`. */
export const useStreamKeys = ({ nextError, showNew, toggleWide }: Actions) => {
  const settings = useSettingsStore()
  const actions: Record<string, () => void> = {
    'stream-error': nextError,
    'stream-new': showNew,
    'stream-wide': toggleWide
  }
  const onKeydown = (e: KeyboardEvent) => {
    if (!settings.isSingleKeyShortcutsEnabled) return
    if (hasCommandModifier(e) || isTextFieldFocused() || isModalOpen()) return
    const action = actions[shortcutFor('stream', e.key) ?? '']
    if (!action) return
    e.preventDefault()
    action()
  }
  onMounted(() => {
    mountedStreams.value += 1
    document.addEventListener('keydown', onKeydown)
  })
  onBeforeUnmount(() => {
    mountedStreams.value -= 1
    document.removeEventListener('keydown', onKeydown)
  })
}
