import { watch } from 'vue'
import { useSettingsStore } from '../../stores/settings'
import { useStickyEvents } from './use-sticky-events'

// A lowered limit (in Settings, another tab or the synced settings) releases
// the oldest sticky events, so the block never holds more than the limit
// (frontend#415). Call once, in the app's setup: it stops with that component.
export const useStickyLimitFit = () => {
  const settings = useSettingsStore()
  const sticky = useStickyEvents()

  watch(
    () => settings.stickyLimit,
    (now, before) => {
      if (now < before) sticky.fitLimit()
    }
  )
}
