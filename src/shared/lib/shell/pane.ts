import { useMediaQuery, useTitle } from '@vueuse/core'
import {
  computed,
  inject,
  onBeforeUnmount,
  provide,
  toRef,
  toValue,
  watch,
  type ComputedRef,
  type InjectionKey,
  type MaybeRefOrGetter,
  type Ref,
  type ShallowRef
} from 'vue'
import type { RouteLocationRaw } from 'vue-router'

// A shell may have two pages on screen: a list and what is opened from it
// (#12593). Each stands in a pane; a page alone on screen has none.
export type PaneName = 'list' | 'detail'

// One thing a list may open.
export type PaneOffer = {
  id: string
  to: RouteLocationRaw
  // The id of its row on the page, when that is another one.
  row?: string
  // What the row is of when it stands for several (equal errors) and leads to one
  // of them, and how many: the one it leads to may change.
  group?: string
  count?: number
}
// What a list tells the shell: what may be opened from it, in its order, and
// how to go to the next one. A list that tells nothing is read by its links.
export type PaneList = {
  offers: PaneOffer[]
  isLoading: boolean
  // Without it the shell goes from link to link.
  step?: (by: 1 | -1) => void
  // «Follow the newest» makes sense here: what comes stands on top.
  canFollow?: boolean
  // How many came and wait outside it since before a pause: a part of its number.
  held?: number
  // It reads well over the whole width too: the shell offers that.
  canBeWide?: boolean
  // What the keys stand on, open or not.
  marked?: () => RouteLocationRaw | undefined
}

export type Pane = {
  name: PaneName
  width: Ref<number>
  // The event, trace, job… in the detail; the list marks it.
  openId: ComputedRef<string | undefined>
  // Not this event alone but all of its request is on screen (Overview).
  isWhole?: ComputedRef<boolean>
  // These events are parts of one trace: a list of traces marks it while any of
  // them is open.
  belong?: (events: string[], traceId: string) => void
  // The address is of this pane's page: it names the browser tab.
  isAddressed: ComputedRef<boolean>
  // The person chose what is in the pane, or acted in it: the shell alone did not.
  isPicked: ComputedRef<boolean>
  // What the list opens is seen beside it; if not, it takes the list's place.
  isBeside: ComputedRef<boolean>
  // Filled by the list while it is on screen.
  list: ShallowRef<PaneList | undefined>
  // Both panes listen for the same keys on the document: which one acts.
  ownsKey: (e: KeyboardEvent) => boolean
}

const PANE: InjectionKey<Pane> = Symbol('pane')

export const providePane = (pane: Pane) => provide(PANE, pane)
export const usePane = () => inject(PANE, undefined)

// Whether the page has room for a wide layout: of a pane its own width decides,
// of a page alone on screen the window's.
export const useRoomFor = (width: { pane: number; window: number }) => {
  const pane = usePane()
  return pane
    ? computed(() => pane.width.value >= width.pane)
    : useMediaQuery(`(min-width: ${width.window}px)`)
}

// The page is a list: says to the shell what can be opened from it.
// Nothing: another list of this page speaks now.
export const usePaneList = (list: () => PaneList | undefined) => {
  const pane = usePane()
  if (pane?.name !== 'list') return
  let own: PaneList | undefined
  watch(
    list,
    (value) => {
      if (value || pane.list.value === own) pane.list.value = value
      own = value
    },
    { immediate: true }
  )
  onBeforeUnmount(() => {
    if (pane.list.value === own) pane.list.value = undefined
  })
}

// A list with two forms: dense rows beside the open one, a table with columns
// where it has the whole width (W) or stands on a page. True: rows.
// `more`: what else the list says to the shell; nothing while it is not shown.
const TABLE_WIDTH = 700
export const useRowList = (
  rows: () => PaneList['offers'],
  isLoading: () => boolean,
  more: (asRows: boolean) => Partial<PaneList> | undefined = () => ({})
) => {
  const pane = usePane()
  const asRows = computed(() => pane?.name === 'list' && pane.width.value < TABLE_WIDTH)
  usePaneList(() => {
    const own = more(asRows.value)
    return own && {
      offers: rows().map(({ id, to, group, count }) => ({ id, to, group, count })),
      isLoading: isLoading(),
      canBeWide: true,
      ...own
    }
  })
  return asRows
}

// The title of the browser tab. Of two pages on screen the addressed one says it.
export const usePaneTitle = (title: MaybeRefOrGetter<string>) => {
  const pane = usePane()
  if (!pane) {
    useTitle(toRef(title) as Ref<string>)
    return
  }
  watch(
    () => (pane.isAddressed.value ? toValue(title) : undefined),
    (value) => {
      if (value !== undefined) document.title = value
    },
    { immediate: true }
  )
}
