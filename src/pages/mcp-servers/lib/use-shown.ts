import { computed, type Ref } from 'vue'
import { useRoomFor } from '@/shared/lib/shell'

/** What stands beside the list: the picked one; where there is room, the first until the person picks. */
export const useShown = (pickedId: Ref<string>, firstId: () => string) => {
  const isWide = useRoomFor({ pane: 1024, window: 1024 })
  const shownId = computed(() => pickedId.value || (isWide.value ? firstId() : ''))
  return { isWide, shownId }
}
