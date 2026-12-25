import { h } from 'vue'
import { later, SkeletonLoader } from '@/shared/ui'

const Loading = () => h(SkeletonLoader, { variant: 'text', rows: 12, 'aria-label': 'Loading events' })

// Cards for a page without a shell (its chunk did not load). The shells bring
// their own list, so one that draws rows does not load the cards.
export const CardsAlone = later(
  () => import('../layout-preview-events/layout-preview-events.vue'),
  Loading,
  'Could not load the events'
)
