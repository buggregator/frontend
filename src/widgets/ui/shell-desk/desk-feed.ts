import { defineAsyncComponent, defineComponent, h } from 'vue'
import { usePaneList } from '@/shared/lib/shell'
import { SkeletonLoader } from '@/shared/ui'

// Says to the shell that a list is on the way, or it would show an empty right side.
const FeedLoading = defineComponent(() => {
  usePaneList(() => ({ offers: [], isLoading: true, step: () => {} }))
  return () => h(SkeletonLoader, { variant: 'text', rows: 12, 'aria-label': 'Loading events' })
})

// The events of a page as rows, grouped by their request. Its own chunk: pages
// without a list of events do not wait for it.
export const DeskFeed = defineAsyncComponent({
  loader: () => import('../event-stream/event-stream.vue'),
  loadingComponent: FeedLoading,
  delay: 0
})
