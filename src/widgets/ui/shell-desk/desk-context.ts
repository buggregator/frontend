import type { ComputedRef, InjectionKey, Ref } from 'vue'
import type { PageSides } from '@/shared/lib/shell'

// What the root of Desk gives the frame of each page.
export type Desk = {
  isPhone: Ref<boolean>
  // What the line of words calls the open page: on a phone it stands right over it.
  pageName: ComputedRef<string | undefined>
  // The page of the list says it has nothing to list (the first start).
  isHeadless: Ref<boolean>
  // The list takes the whole width: there is nothing to open from it.
  isAlone: ComputedRef<boolean>
  // The list has the whole width because the person wants it so (W).
  isWide: ComputedRef<boolean>
  toggleWide: () => void
  // Something is shown beside the list; it has the h1.
  hasDetail: ComputedRef<boolean>
  step: (by: 1 | -1) => void
  // The places beside a page of the whole width; its frame draws them.
  sides: PageSides
  // The one width of what stands on the left, whatever page is open.
  edge: { width: Ref<number>; min: number; max: Ref<number>; first: Ref<number> }
  back: () => void
}
export const DESK: InjectionKey<Desk> = Symbol('desk')

export const LIST_TOOLBAR_ID = 'desk-list-toolbar'
