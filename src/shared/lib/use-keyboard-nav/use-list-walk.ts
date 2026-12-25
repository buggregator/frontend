import { watch, type Ref } from 'vue'
import type { EventId } from '../../types'
import { shortcutFor } from '../shortcuts'
import { useKeyboardNav } from './use-keyboard-nav'

type Options = {
  // Off: the keys do nothing here.
  isOn: Ref<boolean>
  openId: Ref<EventId | undefined>
  open: (id: EventId) => void
  scrollToId?: (id: EventId) => void
}

const WALK = ['list-next', 'list-prev']

/** A list beside what is opened from it: J and K open the next one and the one before. */
export const useListWalk = (ids: Ref<EventId[]>, { isOn, openId, open, scrollToId }: Options) => {
  const { focusedId, select } = useKeyboardNav(ids, {
    ownsKey: (e) => isOn.value && WALK.includes(shortcutFor('event-list', e.key) ?? ''),
    scrollToId
  })
  // Opened by other means, the keys go on from it.
  watch(openId, (id) => select(id ?? null), { immediate: true })
  watch(focusedId, (id) => id && id !== openId.value && open(id))
}
