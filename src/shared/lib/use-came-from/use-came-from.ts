import { nextTick, watch, type Ref } from 'vue'
import { useRouter } from 'vue-router'
import type { EventId } from '../../types'

// The list may still be loading.
const WAIT_MS = 5000

/**
 * Back in a list from the page of one of its events: `select` that event, so J
 * goes on from it. «Back» of the browser leaves the page ahead in the history,
 * a link to the list leaves it behind.
 */
export const useCameFrom = (ids: Ref<EventId[]>, select: (id: EventId) => void) => {
  const { forward, back } = useRouter().options?.history?.state ?? {}
  const parts = [forward, back].map((path) => (typeof path === 'string' ? path.split(/[/?#]/) : []))
  if (!parts.flat().length) return

  const find = () => {
    // Ahead first: behind may be an event opened before.
    for (const path of parts) {
      const id = ids.value.find((own) => path.includes(own))
      if (id) return id
    }
  }
  const isElsewhere = () => !!document.activeElement && document.activeElement !== document.body
    && document.activeElement.id !== 'main-content'

  const until = Date.now() + WAIT_MS
  const stop = watch(
    ids,
    async () => {
      const id = find()
      if (!id && Date.now() < until) return
      await nextTick()
      stop()
      if (id && !isElsewhere()) select(id)
    },
    { immediate: true, flush: 'post' }
  )
}
