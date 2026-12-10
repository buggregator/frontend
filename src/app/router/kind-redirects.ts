import type { LocationQuery, RouteLocationRaw } from 'vue-router'
import { showToast } from '@/shared/lib/use-keyboard-nav'
import { useSettingsStore } from '@/shared/stores'
import { RouteName } from '@/shared/types'

const MOVED: Partial<Record<RouteName, string>> = {
  [RouteName.Traces]: 'Sentry › Traces moved here: this list with Source: Sentry',
  [RouteName.Logs]: 'Sentry › Logs moved here: this list with Source: Sentry'
}

// Said once a session: the person knows by then.
const told = new Set<RouteName>()

// Menu variant B (#9246, design #9236 B states): the menu has no Sentry
// section, so its Traces and Logs tabs open the kind's own page filtered to
// Sentry. Old links keep working. Other variants keep the tab.
export const sentryTabToKindPage =
  (page: RouteName.Traces | RouteName.Logs) =>
  (to: { query: LocationQuery }): RouteLocationRaw | true => {
    if (useSettingsStore().navVariant !== 'b') return true
    if (!told.has(page)) {
      told.add(page)
      showToast(MOVED[page]!, 4000)
    }
    return { name: page, query: { ...to.query, source: 'sentry' } }
  }
