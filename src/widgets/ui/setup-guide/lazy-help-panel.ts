import { lazyWindow } from '@/shared/lib/lazy-window'

// One for every button that opens it: fetched once.
export const SetupHelpPanel = lazyWindow(() => import('./setup-help-panel.vue').then((m) => m.default))
