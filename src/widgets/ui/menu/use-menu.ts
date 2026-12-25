import { storeToRefs } from 'pinia'
import { computed } from 'vue'
import { useRoute, type RouteLocationNormalizedLoaded } from 'vue-router'
import { useKindCounts } from '@/entities/sentry/lib'
import { useXdebugEnabled } from '@/entities/xdebug/lib'
import { useEvents } from '@/shared/lib/use-events'
import { useSeenEvents } from '@/shared/lib/use-seen-events'
import { useEventsStore, useSettingsStore } from '@/shared/stores'
import { RouteName, type EventType } from '@/shared/types'
import { entryOfRoute, isEntryActive, MENU_ENTRIES, menuEntry, type MenuEntryId } from './registry'

// The registry on this server: what is there, what Settings › Menu hides, how
// much arrived and how much of it is new. A shell only draws it.
// `at`: the page the menu marks, when it is not the address (a list with an
// event opened beside it).
export const useMenu = (at?: Pick<RouteLocationNormalizedLoaded, 'name' | 'params'>) => {
  const route = at ?? useRoute()
  const { availableEvents, hiddenMenuItems } = storeToRefs(useSettingsStore())
  const { lockedIds } = storeToRefs(useEventsStore())
  const { getItemsCount } = useEvents()
  const { counts } = useKindCounts()
  const xdebug = useXdebugEnabled()

  const isOnServer = (module: string) =>
    module === 'xdebug' ? xdebug.value : availableEvents.value.includes(module)

  // On this server and not hidden.
  const isShown = (id: MenuEntryId) => {
    const { modules, settingId } = menuEntry(id)
    return (
      (!modules.length || modules.some(isOnServer)) &&
      !(settingId && hiddenMenuItems.value.includes(settingId))
    )
  }

  // What is on screen counts as seen: one type on its page, all of them on All
  // events. Hidden types too, so they do not pile up «N new» while off.
  const allTypes = Object.values(MENU_ENTRIES).flatMap((entry) => entry.types as EventType[])
  const viewing = computed(() =>
    route.name === RouteName.Home
      ? allTypes.filter((type) => isOnServer(type))
      : (entryOfRoute(route)?.types ?? [])
  )
  const { newCount } = useSeenEvents(viewing)

  const sum = (types: EventType[], of: (type: EventType) => number) =>
    types.reduce((n, type) => n + of(type), 0)

  // null: not known (yet), or the entry counts nothing.
  const total = (id: MenuEntryId): number | null => {
    const { count, types } = menuEntry(id)
    if (id === 'favorites') return lockedIds.value.length
    if (id === 'home') return sum(allTypes, getItemsCount.value)
    if (count) return counts.value?.[count] ?? null
    return types.length ? sum(types, getItemsCount.value) : null
  }

  return {
    isShown,
    total,
    fresh: (id: MenuEntryId) => sum(menuEntry(id).types, newCount),
    isActive: (id: MenuEntryId) => isEntryActive(menuEntry(id), route)
  }
}
