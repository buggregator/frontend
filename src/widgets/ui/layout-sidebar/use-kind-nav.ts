import { storeToRefs } from 'pinia'
import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { useKindCounts } from '@/entities/sentry/lib'
import { useXdebugEnabled } from '@/entities/xdebug/lib'
import { useEvents } from '@/shared/lib/use-events'
import { useSettingsStore } from '@/shared/stores'
import { kindNav } from './kind-nav'

// The menu variant B model on this server (#9246): what it takes, what
// Settings › Menu hides, and how much of each kind arrived. The menu and the
// Home cards read the same groups, so the two always agree.
// enabled: off, nothing is asked and the groups are empty.
export const useKindNav = (enabled: MaybeRefOrGetter<boolean>) => {
  const { availableEvents, hiddenMenuItems, isMockServerAvailable } = storeToRefs(useSettingsStore())
  const { counts } = useKindCounts(enabled)
  const { getItemsCount } = useEvents()
  const xdebugEnabled = useXdebugEnabled()

  const groups = computed(() =>
    toValue(enabled)
      ? kindNav({
          available: availableEvents.value,
          isShown: (id) => !hiddenMenuItems.value.includes(id),
          counts: counts.value,
          feedCount: (type) => getItemsCount.value(type),
          mockServer: isMockServerAvailable.value,
          xdebug: xdebugEnabled.value
        })
      : []
  )

  return { groups }
}
