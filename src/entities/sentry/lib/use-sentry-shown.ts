import { onScopeDispose, reactive, watch } from 'vue'
import type { SentryTab } from './use-sentry-filters'

// What the open Sentry list shows while it is filtered, for its tab in the
// header: «13 of 500» (#11898). undefined: not filtered, the tab has the total.
const shown = reactive<Partial<Record<SentryTab, number>>>({})

export const sentryShown = shown as Readonly<typeof shown>

export const useSentryShown = (tab: SentryTab, count: () => number | undefined) => {
  watch(count, (n) => (shown[tab] = n), { immediate: true })
  onScopeDispose(() => delete shown[tab])
}
