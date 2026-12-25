import type { EventId, ServerEvent } from '../../types'
import { copyTextToClipboard } from '../clipboard'
import { UNFAVORITED_STICKY, useStickyEvents } from '../sticky-events'
import { useEvents } from '../use-events'
import { showToast } from '../use-keyboard-nav'

/** What a key or a button of a list does to its events, each says how it went. */
export const useEventActions = () => {
  const { events, lockedIds } = useEvents()
  const sticky = useStickyEvents()
  const isFavorite = (id: EventId) => lockedIds.items.value.includes(id)

  // Favorites stay, whatever stands in the same row.
  const remove = async (ids: EventId[]) => {
    const own = ids.filter((id) => !isFavorite(id))
    if (!own.length) {
      showToast('Remove the event from favorites to delete it')
      return
    }
    if (await events.removeList(own)) showToast(own.length === 1 ? 'Event deleted' : `${own.length} events deleted`)
  }

  const toggleFavorite = async (id: EventId) => {
    if (isFavorite(id)) {
      const text = sticky.isSticky(id) ? UNFAVORITED_STICKY : 'Removed from favorites'
      if (await lockedIds.remove(id)) showToast(text)
    } else if (await lockedIds.add(id)) {
      showToast('Added to favorites')
    }
  }

  const toggleSticky = (id: EventId) => {
    if (sticky.isSticky(id)) {
      sticky.unstick(id)
      showToast('Released from the top; the event is still in favorites')
    } else if (sticky.stick(id)) {
      showToast('Kept on top of the list, and added to favorites')
    }
  }

  const copyPayload = async (event: ServerEvent<unknown> | undefined) => {
    if (!event) return
    await copyTextToClipboard(JSON.stringify(event.payload, null, 2))
    showToast('Payload copied')
  }

  return { isFavorite, remove, toggleFavorite, toggleSticky, copyPayload }
}
