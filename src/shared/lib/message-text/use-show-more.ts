import { useResizeObserver } from '@vueuse/core'
import { storeToRefs } from 'pinia'
import { computed, onMounted, onUpdated, ref, watch, type Ref } from 'vue'
import { useEventsStore } from '../../stores'

// Messages the person opened to their end, by event id. Outside the card: the
// feed unmounts cards that scroll away and mounts them again.
const openedIds = ref(new Set<string>())

// The end of a cut box fades out.
const FADE = 46

/** A box of limited height: whether it hides something, and «Show more» in place.
 * `room`: the height at which the first hit of the search is clear of the fade,
 * for `max-height`: what stands above the text takes a different height in each. */
export const useShowMore = (id: () => string, box: Ref<HTMLElement | null>) => {
  const isCut = ref(false)
  const room = ref('0px')
  const measure = () => {
    const el = box.value
    const mark = el?.querySelector('.message-text mark')
    room.value = el && mark
      ? `${Math.ceil(mark.getBoundingClientRect().bottom - el.getBoundingClientRect().top + FADE)}px`
      : '0px'
    isCut.value = !!el && el.scrollHeight > el.clientHeight + 2
  }
  onMounted(measure)
  onUpdated(measure)
  useResizeObserver(box, measure)
  // The marks are drawn by the text itself, the card may not update.
  watch(storeToRefs(useEventsStore()).searchQuery, measure, { flush: 'post' })

  const isOpen = computed(() => openedIds.value.has(id()))
  const toggle = () => {
    if (!openedIds.value.delete(id())) openedIds.value.add(id())
  }

  return { isOpen, isCut, room, toggle }
}
