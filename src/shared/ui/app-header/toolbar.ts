import { computed, inject, provide, toValue, type InjectionKey, type MaybeRefOrGetter } from 'vue'

// Row 2 of the page header has this id: a page part rendered below the
// header (an event's tabs, the views of a trace) moves its controls there.
export const APP_HEADER_TOOLBAR_ID = 'app-header-toolbar'

const HEADER_TOOLBAR: InjectionKey<MaybeRefOrGetter<boolean>> = Symbol('header-toolbar')

// Called by the frame of the page: with `on`, the header has row 2 and the
// parts below may put their controls into it. Without it they stay in place.
export const provideHeaderToolbar = (on: MaybeRefOrGetter<boolean> = true) =>
  provide(HEADER_TOOLBAR, on)

// Two pages on screen at once have two headers: each frame names its own row 2.
const HEADER_TOOLBAR_ID: InjectionKey<string> = Symbol('header-toolbar-id')
export const provideHeaderToolbarId = (id: string) => provide(HEADER_TOOLBAR_ID, id)
export const useHeaderToolbarId = () => inject(HEADER_TOOLBAR_ID, APP_HEADER_TOOLBAR_ID)

export const useHeaderToolbar = () => {
  const on = inject(HEADER_TOOLBAR, false)
  return computed(() => toValue(on))
}
