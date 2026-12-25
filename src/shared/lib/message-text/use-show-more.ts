import { useResizeObserver } from '@vueuse/core'
import { computed, onMounted, onUpdated, ref, type Ref } from 'vue'

// Messages the person opened to their end, by event id. Outside the card: the
// feed unmounts cards that scroll away and mounts them again.
const openedIds = ref(new Set<string>())

/** A box of limited height: whether it hides something, and «Show more» in place. */
export const useShowMore = (id: () => string, box: Ref<HTMLElement | null>) => {
  const isCut = ref(false)
  const measure = () => {
    const el = box.value
    isCut.value = !!el && el.scrollHeight > el.clientHeight + 2
  }
  onMounted(measure)
  onUpdated(measure)
  useResizeObserver(box, measure)

  const isOpen = computed(() => openedIds.value.has(id()))
  const toggle = () => {
    if (!openedIds.value.delete(id())) openedIds.value.add(id())
  }

  return { isOpen, isCut, toggle }
}
