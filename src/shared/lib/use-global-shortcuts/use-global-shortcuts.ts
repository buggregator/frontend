import { storeToRefs } from 'pinia'
import { onMounted, onBeforeUnmount, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useConnectionStore, useEventsStore, useSettingsStore } from '../../stores'
import { RouteName } from '../../types'
import { isCommandPaletteOpen } from '../command-palette'
import { NAV_TYPES, shortcutFor } from '../shortcuts'
import { runToastAction, toastAction } from '../toast'
import { hasCommandModifier, isModalOpen, isTextFieldFocused, showToast } from '../use-keyboard-nav'


// The place of the key where the layout has no Latin letters («я» for Z).
const isLetter = (e: KeyboardEvent, letter: string) =>
  /^[a-z]$/i.test(e.key) ? e.key.toLowerCase() === letter : e.code === `Key${letter.toUpperCase()}`

export const isShortcutsOverlayOpen = ref(false)

export function useGlobalShortcuts() {
  const router = useRouter()
  const settingsStore = useSettingsStore()
  const eventsStore = useEventsStore()
  const connectionStore = useConnectionStore()
  const { isSingleKeyShortcutsEnabled } = storeToRefs(settingsStore)

  const handleKeydown = (e: KeyboardEvent) => {
    // Ctrl/⌘+K: the «Go to» window. It has a modifier, so it works in a text
    // field and with single-key shortcuts off. Shift+Ctrl+K is left alone.
    if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && isLetter(e, 'k')) {
      e.preventDefault()
      // Not over a dialog with something typed in it. The two of its own it may close.
      const isOwn = isShortcutsOverlayOpen.value || isCommandPaletteOpen.value
      if (document.querySelector('dialog[open]') && !isOwn) return
      isShortcutsOverlayOpen.value = false
      isCommandPaletteOpen.value = !isCommandPaletteOpen.value
      return
    }

    // Ctrl/⌘+Z: the «Undo» of the notice on screen; in a text field it is the field's.
    if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && isLetter(e, 'z')) {
      if (!toastAction.value || isTextFieldFocused()) return
      e.preventDefault()
      runToastAction()
      return
    }

    // Escape closes overlay
    if (e.key === 'Escape' && isShortcutsOverlayOpen.value) {
      e.preventDefault()
      isShortcutsOverlayOpen.value = false
      return
    }

    // Taken by what has the focus: «0» fits a diagram.
    if (e.defaultPrevented) return

    // Every shortcut below is a single key (WCAG 2.1.4: it can be turned off)
    if (!isSingleKeyShortcutsEnabled.value || hasCommandModifier(e)) return

    const id = shortcutFor('everywhere', e.key)

    if (id === 'help') {
      if ((isTextFieldFocused() || isModalOpen()) && !isShortcutsOverlayOpen.value) return
      e.preventDefault()
      isShortcutsOverlayOpen.value = !isShortcutsOverlayOpen.value
      return
    }

    // All other shortcuts: skip in a text field and behind a dialog
    if (!id || isTextFieldFocused() || isShortcutsOverlayOpen.value || isModalOpen()) return

    if (id === 'go-home') {
      e.preventDefault()
      router.push({ name: RouteName.Home })
      return
    }

    if (id === 'go-favorites') {
      e.preventDefault()
      router.push({ name: RouteName.Favorites })
      return
    }

    // The live control at the bottom of the menu, which does nothing either
    // while the connection is down.
    if (id === 'pause') {
      if (!connectionStore.isConnectedWS || e.repeat) return
      e.preventDefault()
      eventsStore.togglePause()
      showToast(eventsStore.isPaused ? 'Paused. P resumes' : 'Live')
      return
    }

    // go-<type>: the digit keys, in NAV_TYPES order
    const type = NAV_TYPES.find((t) => id === `go-${t}`)
    if (type && settingsStore.availableEvents.includes(type)) {
      e.preventDefault()
      router.push({ name: RouteName.EventList, params: { type } })
    }
  }

  onMounted(() => {
    document.addEventListener('keydown', handleKeydown)
  })

  onBeforeUnmount(() => {
    document.removeEventListener('keydown', handleKeydown)
  })

  return {
    isShortcutsOverlayOpen,
  }
}
