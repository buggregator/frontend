import { useEventListener, useMutationObserver, useResizeObserver } from '@vueuse/core'
import { nextTick, onMounted, ref, watch, type Ref } from 'vue'
import { isFilterOn, type BarFilter } from './types'

// What gives way when the line of a filter bar does not fit (#11898). The
// steps add up; the first one that fits wins.
// 1 the numbers and the words of the actions; 2 the source is a field; 3 the
// view switch is icons; 4 a choice of three or more is a field; 5 a narrow
// search, short values; 6+ one filter each goes into «+ Filter»: from the
// right, those that are off first; last, the search gives way.
export type BarFold = {
  noCounts: boolean
  sourceField: boolean
  viewIcons: boolean
  choiceField: boolean
  narrow: boolean
  tight: boolean
  // Ids of the filters inside «+ Filter».
  folded: string[]
}

const FIRST_FILTER_STEP = 6
// From this width of the line on the search is wider.
const WIDE = 1400
export const lastStep = (filters: BarFilter[]) => FIRST_FILTER_STEP + filters.length

// `keep`: the filter picked last from «+ Filter» goes back in last.
export const foldAt = (step: number, filters: BarFilter[], keep = ''): BarFold => {
  const rest = [...filters].reverse().filter((f) => f.id !== keep)
  const order = [
    ...rest.filter((f) => !isFilterOn(f)),
    ...rest.filter(isFilterOn),
    ...filters.filter((f) => f.id === keep)
  ]
  return {
    noCounts: step >= 1,
    sourceField: step >= 2,
    viewIcons: step >= 3,
    choiceField: step >= 4,
    narrow: step >= 5,
    tight: step >= lastStep(filters),
    folded: order.slice(0, Math.max(0, step - FIRST_FILTER_STEP + 1)).map((f) => f.id)
  }
}

type Settings = {
  // The line itself; its children are measured.
  bar: Ref<HTMLElement | null>
  filters: () => BarFilter[]
  // Anything else that changes a width.
  content: () => unknown
  isOff: () => boolean
}

const OPEN = '[aria-expanded="true"]'

// Measures the line, not the window: the menu beside it has four widths. Every
// change starts from step 0 and settles in microtasks, before the next paint.
export const useBarFold = ({ bar, filters, content, isOff }: Settings) => {
  const step = ref(0)
  const isWide = ref(false)
  let run = 0
  let isWaiting = false

  const fits = () => {
    const el = bar.value
    if (!el) return true
    const style = getComputedStyle(el)
    const px = (value: string) => parseFloat(value) || 0
    const children = (Array.from(el.children) as HTMLElement[]).filter((c) => c.offsetWidth > 0)
    const gaps = px(style.columnGap) * Math.max(0, children.length - 1)
    const room = el.clientWidth - px(style.paddingLeft) - px(style.paddingRight)
    return children.reduce((sum, c) => sum + c.offsetWidth, gaps) <= room
  }

  // The field that had the focus may be another element now, or in «+ Filter».
  const focusedFilter = () => {
    const el = document.activeElement as HTMLElement | null
    return bar.value?.contains(el)
      ? el?.closest<HTMLElement>('[data-filter]')?.dataset.filter
      : undefined
  }
  const returnFocus = (id: string | undefined) => {
    if (id === undefined || bar.value?.contains(document.activeElement)) return
    const fields = Array.from(bar.value?.querySelectorAll<HTMLElement>('[data-filter]') ?? [])
    const field =
      fields.find((f) => f.dataset.filter === id) ?? fields.find((f) => !f.dataset.filter)
    field?.querySelector<HTMLElement>('button')?.focus({ preventScroll: true })
  }

  let focused: string | undefined
  const settle = async () => {
    // A list that is open would close: later, when it does.
    if (bar.value?.querySelector(OPEN)) {
      isWaiting = true
      return
    }
    isWaiting = false
    const mine = ++run
    isWide.value = (bar.value?.clientWidth ?? 0) >= WIDE
    focused = focusedFilter() ?? focused
    const last = isOff() ? 0 : lastStep(filters())
    for (let at = 0; at <= last; at++) {
      step.value = at
      await nextTick()
      if (mine !== run) return
      if (fits()) break
    }
    returnFocus(focused)
    focused = undefined
  }

  onMounted(settle)
  useResizeObserver(bar, settle)
  // The page's fonts change every width.
  if (document.fonts) useEventListener(document.fonts, 'loadingdone', settle)
  watch(() => [isOff(), content()], settle, { flush: 'post' })
  // The list has closed; its field takes the focus back a tick later. Folding
  // before that would take the field away, and the focus with it.
  const settleAfterList = async () => {
    if (!isWaiting) return
    await nextTick()
    await settle()
  }
  useMutationObserver(bar, settleAfterList, {
    attributes: true,
    subtree: true,
    attributeFilter: ['aria-expanded']
  })

  return { step, isWide, settle }
}
