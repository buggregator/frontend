import { defineComponent, h, shallowRef, type Component } from 'vue'
import { logger } from '@/shared/lib/logger'
import { usePaneList } from '@/shared/lib/shell'
import { SkeletonLoader, StatusPanel } from '@/shared/ui'

/**
 * A big part of Desk in a chunk of its own, loaded after the first page. One
 * that does not load says so and can be asked for again: defineAsyncComponent
 * tries once and keeps the failure.
 */
export const later = (load: () => Promise<{ default: Component }>, Loading: Component, title: string) => {
  const loaded = shallowRef<Component>()
  const failed = shallowRef(false)
  const ask = async () => {
    failed.value = false
    try {
      loaded.value = (await load()).default
    } catch (error) {
      logger([`UI: ${title}`, error])
      failed.value = true
    }
  }
  return defineComponent({
    inheritAttrs: false,
    setup(_, { attrs, slots }) {
      if (!loaded.value) ask()
      return () => {
        if (loaded.value) return h(loaded.value, attrs, slots)
        if (!failed.value) return h(Loading)
        return h(StatusPanel, {
          tone: 'error',
          title,
          text: 'A part of the page did not arrive. If it fails again, reload the page: the server may have been updated.',
          actionLabel: 'Try again',
          onAction: ask
        })
      }
    }
  })
}

// Says to the shell that a list is on the way, or it would show an empty right side.
const FeedLoading = defineComponent(() => {
  usePaneList(() => ({ offers: [], isLoading: true, step: () => {} }))
  return () => h(SkeletonLoader, { variant: 'text', rows: 12, 'aria-label': 'Loading events' })
})

// The events of a page as rows, grouped by their request.
export const DeskFeed = later(() => import('../event-stream/event-stream.vue'), FeedLoading, 'Could not load the list')

// The opened event with all its request did.
export const DeskEvent = later(() => import('../request-desk/request-desk.vue'), SkeletonLoader, 'Could not load the event')
