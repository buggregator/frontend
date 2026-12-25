import { computed, shallowRef, type Component } from 'vue'
import { useSettingsStore } from '../../stores/settings'
import type { ServerEvent } from '../../types'

type NavVariant = ReturnType<typeof useSettingsStore>['navVariant']

// A shell is the menu, the header and the place of a page (#12476, plan
// #12454). There is one per look; src/app picks it, PageFrame puts pages in it.
export type Shell = {
  component: Component
  // Stands around the pages and draws RouterView itself: a shell that keeps
  // something on screen from page to page. Without it, each page has its own.
  root?: Component
  // How this shell lists events, with the props of LayoutPreviewEvents. It comes
  // with the shell, so each look loads its own list only; without it, cards
  // that load after the page (widgets/ui/event-feed).
  feed?: Component
  // How this shell shows an opened event or a trace, with all its request did
  // (Desk); without it, the page of the event or of the trace alone. It takes OpenedEventProps and,
  // while there is no event, the default slot: loading, gone, failed.
  event?: Component
  // The menu of this shell is fixed: pages behave as with this variant,
  // whatever Settings › Navigation holds for today's look.
  navVariant?: NavVariant
  // Settings that do nothing in this shell, by their id in SETTINGS_ITEMS. The
  // page does not show them; their values stay for the look that has them.
  hiddenSettings?: string[]
  // How much more it has above a page than the other shells do, px: for a part
  // that is as tall as the window leaves.
  above?: number
  // It shows the views of a page as tabs of its own, in one place for all of
  // them: List and Map of the traces.
  hasViewTabs?: boolean
  // What its menu calls a page, by the entry's id; without it, the entry's label.
  pageName?: (id: string) => string | undefined
}

export type OpenedEventProps = {
  // Empty when a trace is opened by its own address.
  eventId: string
  traceId?: string
  event: ServerEvent<unknown> | null
  // Deleted, or the link is wrong: there is nothing to copy or delete.
  isMissing: boolean
  // The page it was opened from, by its address.
  list: string
  // The page of its type, for the way back.
  title: string
  // What one event of its type is called; «Event» until the type is known.
  kind: string
}

const current = shallowRef<Shell | null>(null)

export const setShell = (shell: Shell | null) => {
  current.value = shell
}

export const useShell = () => current

// The menu variant in use. Pages and the router ask here, not the setting:
// it keeps its value while a shell without variants is on.
export const useNavVariant = () => {
  const settings = useSettingsStore()
  return computed<NavVariant>(() => current.value?.navVariant ?? settings.navVariant)
}
