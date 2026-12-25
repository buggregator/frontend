import { defineComponent, h } from 'vue'
import { usePaneList } from '@/shared/lib/shell'
import { later, SkeletonLoader } from '@/shared/ui'

// Says to the shell that a list is on the way, or it would show an empty right side.
const FeedLoading = defineComponent(() => {
  usePaneList(() => ({ offers: [], isLoading: true, step: () => {} }))
  return () => h(SkeletonLoader, { variant: 'rows', rows: 12, 'aria-label': 'Loading events' })
})

// The events of a page as rows, grouped by their request.
export const DeskFeed = later(() => import('../event-stream/event-stream.vue'), FeedLoading, 'Could not load the list')

// The opened event with all its request did.
export const DeskEvent = later(() => import('../request-desk/request-desk.vue'), SkeletonLoader, 'Could not load the event')
