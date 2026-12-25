import { computed, nextTick, watch, type Ref } from 'vue'
import { useRouter } from 'vue-router'
import { eventLink } from '@/shared/lib/event-link'
import { usePane, usePaneList } from '@/shared/lib/shell'
import type { ServerEvent } from '@/shared/types'
import type { StreamLine } from './types'

type Options = {
  // The rows from top to bottom, by their id; the ones kept on top come first.
  rows: Ref<Map<string, { line: StreamLine; key?: string }>>
  // The event a click on a row opens.
  opens: (line: StreamLine) => ServerEvent<unknown>
  // Scrolls to a row.
  reveal: (id: string) => void
  // The group whose head stands for what is open: all of the request, not one
  // of its events.
  headKey: Ref<string | undefined>
  isLoading: Ref<boolean>
  // How many new events wait outside the list.
  held?: () => number
  // The row the keys stand on, and what moves them.
  focusedId: Ref<string | null>
  select: (id: string | null) => void
  focusOn: (id: string) => void
  step: (by: 1 | -1) => void
}

/**
 * The stream beside the event that is open: what the shell may open from it,
 * and which row stands for the open one. Without a pane it is alone.
 */
export const useStreamPane = ({ rows, opens, reveal, headKey, isLoading, held, focusedId, select, focusOn, step }: Options) => {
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
  const isBeside = computed(() => pane?.isBeside.value ?? true)

  // Another part of a request may be open, one this list does not have (the mail
  // of an error). No row is marked then, so X deletes nothing; J and K go on from
  // the row the request was opened from.
  let cameFrom: string | undefined
  watch(
    () => [openId.value, openLine.value?.id, headKey.value] as const,
    ([open, row, head], before) => {
      if (!open) return
      if (row) cameFrom = row
      // The head has no row: X deletes nothing, J goes to the first row under it.
      if (head) {
        select(null)
        return
      }
      // The open one was deleted, and the page of the next is still on its way:
      // useKeyboardNav marks the next row itself, or X would find none.
      // Another one opened, without a row: the gone row may come back, X would take it.
      const isGone =
        !row && open === before?.[0] && !!focusedId.value && !rows.value.has(focusedId.value)
      if (!isGone) select(row ?? null)
    },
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
  }

  // The newest one is offered first, the ones kept on top last.
  const offers = computed(() => {
    const [own, sticky] = [true, false].map((inFeed) => all.value.filter(({ key }) => !!key === inFeed))
    return [...own, ...sticky].flatMap(({ line }) => {
      const first = opens(line)
      return [first, ...line.events.filter((e) => e !== first)].map((event) => ({
        id: event.uuid,
        to: eventLink(event),
        row: line.id
      }))
    })
  })
  usePaneList(() => ({
    offers: offers.value,
    isLoading: isLoading.value,
    held: held?.() ?? 0,
    canBeWide: true,
    canFollow: true,
    marked: () => {
      const line = focused()
      return line && eventLink(opens(line))
    },
    step: (by) => {
      const under = headKey.value && all.value.find(({ key }) => key === headKey.value)?.line.id
      if (under && by > 0) focusOn(under)
      else if (under) select(under)
      else if (!focused() && cameFrom && rows.value.has(cameFrom)) select(cameFrom)
      if (!under || by < 0) step(by)
      const line = focused()
      if (line && (under ? by > 0 || line.id !== under : line.id !== openLine.value?.id) && (openId.value || isBeside.value)) router.push(eventLink(opens(line)))
    }
  }))

  return { openId, openLine, isBeside }
}
