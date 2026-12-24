import { computed, nextTick, onBeforeUnmount, watch, type Ref } from 'vue'
import { useRouter } from 'vue-router'
import { eventLink } from '@/shared/lib/event-link'
import { usePane } from '@/shared/lib/shell'
import type { ServerEvent } from '@/shared/types'
import type { StreamLine } from './types'

type Options = {
  // The rows from top to bottom, by their id; the ones kept on top come first.
  rows: Ref<Map<string, { line: StreamLine; key?: string }>>
  // The event a click on a row opens.
  opens: (line: StreamLine) => ServerEvent<unknown>
  // Scrolls to a row.
  reveal: (id: string) => void
  isLoading: Ref<boolean>
  // The row the keys stand on, and what moves them.
  focusedId: Ref<string | null>
  select: (id: string | null) => void
  step: (by: 1 | -1) => void
}

/**
 * The stream beside the event that is open: what the shell may open from it,
 * and which row stands for the open one. Without a pane it is alone.
 */
export const useStreamPane = ({ rows, opens, reveal, isLoading, focusedId, select, step }: Options) => {
  const router = useRouter()
  const pane = usePane()
  const openId = computed(() => pane?.openId.value)
  const all = computed(() => [...rows.value.values()])
  const openLine = computed(() =>
    openId.value
      ? all.value.find(({ line }) => line.events.some(({ uuid }) => uuid === openId.value))?.line
      : undefined
  )
  const focused = () => (focusedId.value ? rows.value.get(focusedId.value)?.line : undefined)

  // A list that takes the whole screen is not left by itself: there the keys
  // only mark a row, and what comes does not open.
  const canShow = () => !!openId.value || (pane?.isBeside.value ?? true)

  watch(
    () => [openId.value, openLine.value?.id] as const,
    ([open, row]) => open && select(row ?? null),
    { immediate: true }
  )

  if (pane?.name === 'list') {
    // By a link or after a reload: the open event is somewhere below.
    const stop = watch(
      () => openLine.value?.id,
      async (row) => {
        if (!row) return
        await nextTick()
        stop()
        if (!pane.isAddressed.value) reveal(row)
      },
      { immediate: true }
    )
    // The newest one is offered first, the ones kept on top last.
    const offers = computed(() => {
      const [own, sticky] = [true, false].map((inFeed) => all.value.filter(({ key }) => !!key === inFeed))
      return [...own, ...sticky].flatMap(({ line }) => {
        const first = opens(line)
        return [first, ...line.events.filter((e) => e !== first)].map((event) => ({
          id: event.uuid,
          to: eventLink(event)
        }))
      })
    })
    watch(
      [offers, isLoading],
      () => {
        pane.list.value = {
          offers: offers.value,
          isLoading: isLoading.value,
          canBeWide: true,
          marked: () => {
            const line = focused()
            return line && eventLink(opens(line))
          },
          step: (by) => {
            step(by)
            const line = focused()
            if (line && line.id !== openLine.value?.id && canShow()) router.push(eventLink(opens(line)))
          }
        }
      },
      { immediate: true }
    )
    onBeforeUnmount(() => (pane.list.value = undefined))
  }

  // The open event was deleted from its row: its neighbour takes the place.
  const replaceOpen = (at: number) => {
    if (!pane || pane.isAddressed.value) return
    const next = all.value[Math.min(at, all.value.length - 1)]
    if (next) router.replace(eventLink(opens(next.line)))
  }

  return { openId, openLine, canShow, replaceOpen }
}
