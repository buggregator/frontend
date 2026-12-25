import { storeToRefs } from 'pinia'
import { nextTick, ref, onMounted, onBeforeUnmount, watch, type Ref } from 'vue'
import { useSettingsStore } from '../../stores'
import type { EventId } from '../../types'
import { shortcutFor } from '../shortcuts'
import { showToast } from '../toast'
import { hasCommandModifier, isControlFocused, isModalOpen, isTextFieldFocused } from './keyboard-guards'

export type KeyboardNavCallbacks = {
  onOpen?: (id: EventId) => void
  onDelete?: (id: EventId) => unknown
  onLock?: (id: EventId) => void
  onSticky?: (id: EventId) => void
  onCopyPayload?: (id: EventId) => void
  onScreenshot?: (id: EventId) => void
  // Brings the focused event into view. Default: scroll its element, which a
  // virtual list may not have rendered. Keyboard focus moves to the card after it.
  scrollToId?: (id: EventId) => void | Promise<void>
  // Two pages on screen: whether a key is for this list (shared/lib/shell).
  ownsKey?: (e: KeyboardEvent) => boolean
}

// Shared state for screenshot mode — cards hide controls when their id is here
export const screenshotingEventId = ref<string | null>(null)

// As long as a card folds away.
const NEXT_AFTER_MS = 400

const ACTION_IDS = new Set(['list-delete', 'list-pin', 'list-sticky', 'list-copy', 'list-screenshot'])

export function useKeyboardNav(
  eventIds: Ref<EventId[]>,
  options: KeyboardNavCallbacks = {}
) {
  const focusedIndex = ref(-1)
  const focusedId = ref<EventId | null>(null)
  const { isSingleKeyShortcutsEnabled } = storeToRefs(useSettingsStore())

  // The selection is also keyboard focus, so a screen reader reads the card.
  // A virtual list renders the card only once it is scrolled to.
  const scrollToFocused = async () => {
    const id = focusedId.value
    if (!id) return
    if (options.scrollToId) {
      await options.scrollToId(id)
    } else {
      document.getElementById(id)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    }
    if (focusedId.value === id) document.getElementById(id)?.focus({ preventScroll: true })
  }

  // An event opened by other means than the keys: they go on from it.
  const select = (id: EventId | null) => {
    focusedId.value = id
    focusedIndex.value = id ? eventIds.value.indexOf(id) : -1
  }
  const focusOn = (id: EventId) => {
    select(id)
    scrollToFocused()
  }

  // From where the selected event is now: new ones may have come above it.
  const step = (by: 1 | -1) => {
    const at = focusedId.value ? eventIds.value.indexOf(focusedId.value) : -1
    if (at >= 0) updateFocus(at + by)
    // It has left the list: the next one stands in its place already.
    else updateFocus(focusedIndex.value + (by > 0 && focusedIndex.value >= 0 ? 0 : by))
  }

  const updateFocus = (index: number) => {
    const ids = eventIds.value
    if (ids.length === 0) return

    focusedIndex.value = Math.max(0, Math.min(index, ids.length - 1))
    focusedId.value = ids[focusedIndex.value]
    scrollToFocused()
  }

  // The next one is marked once the event has left the list: a favorite stays,
  // and so does one the server did not delete. Not at once, so that a second X
  // does not take the next one too.
  let deleting: EventId | null = null
  watch(
    eventIds,
    (ids, before) => {
      const id = deleting
      if (!id || ids.includes(id)) return
      deleting = null
      const place = Math.min(before.indexOf(id), ids.length - 1)
      if (focusedId.value !== id) return
      if (place < 0) {
        select(null)
        return
      }
      // Its own place, not cut to the shorter list: K goes to the one above it.
      focusedIndex.value = before.indexOf(id)
      const next = ids[place]
      setTimeout(() => {
        // «Undo» was quicker: it is there again.
        if (focusedId.value !== id || eventIds.value.includes(id)) return
        const to = eventIds.value.includes(next) ? next : eventIds.value[place]
        // The person has begun to type: the field keeps the focus.
        if (isTextFieldFocused()) select(to ?? null)
        else if (to) focusOn(to)
      }, NEXT_AFTER_MS)
    },
    { flush: 'sync' }
  )

  const handleKeydown = (e: KeyboardEvent) => {
    if (!isSingleKeyShortcutsEnabled.value) return
    if (hasCommandModifier(e) || isTextFieldFocused() || isModalOpen()) return

    const ids = eventIds.value
    if (ids.length === 0) return

    const id = shortcutFor('event-list', e.key)
    if (!id || options.ownsKey?.(e) === false) return

    // Navigation (works without focus)
    switch (id) {
      case 'list-next':
        e.preventDefault()
        step(1)
        return
      case 'list-prev':
        e.preventDefault()
        step(-1)
        return
      case 'list-open':
        if (focusedId.value && options.onOpen && !isControlFocused()) {
          e.preventDefault()
          options.onOpen(focusedId.value)
        }
        return
      case 'list-clear':
        focusedIndex.value = -1
        focusedId.value = null
        return
    }

    // Action keys — require focused event
    if (ACTION_IDS.has(id)) {
      if (!focusedId.value) {
        showToast('Press j/k to select an event first')
        return
      }

      e.preventDefault()

      switch (id) {
        case 'list-delete':
          if (options.onDelete) {
            // Gone already, the next one is not marked yet.
            if (!ids.includes(focusedId.value)) return
            const asked = focusedId.value
            deleting = asked
            // Nothing was deleted: it may leave the list later for another reason.
            Promise.resolve(options.onDelete(asked)).finally(() => {
              if (deleting === asked) deleting = null
            })
          }
          break
        case 'list-pin':
          if (options.onLock) {
            options.onLock(focusedId.value)
          }
          break
        case 'list-sticky':
          if (options.onSticky) {
            const moved = focusedId.value
            options.onSticky(moved)
            // The card is drawn anew at its other place.
            nextTick(() => {
              if (focusedId.value === moved && !isTextFieldFocused()) scrollToFocused()
            })
          }
          break
        case 'list-copy':
          if (options.onCopyPayload) {
            options.onCopyPayload(focusedId.value)
          }
          break
        case 'list-screenshot':
          if (options.onScreenshot) {
            options.onScreenshot(focusedId.value)
          }
          break
      }
    }
  }

  onMounted(() => {
    document.addEventListener('keydown', handleKeydown)
  })

  onBeforeUnmount(() => {
    document.removeEventListener('keydown', handleKeydown)
  })

  return {
    focusedId,
    focusedIndex,
    focusOn,
    select,
    step,
  }
}
