import { defineAsyncComponent } from 'vue'

// Setup help loads on demand, the header button too: the first load stays
// within its budget (#5941).
export const SetupGuide = defineAsyncComponent(() => import('./setup-guide.vue'))
export const NoEventsYet = defineAsyncComponent(() => import('./no-events-yet.vue'))
export const SetupSample = defineAsyncComponent(() => import('./setup-sample.vue'))
export const ConnectAgent = defineAsyncComponent(() => import('./connect-agent.vue'))
export const SetupHelpButton = defineAsyncComponent(() => import('./setup-help-button.vue'))
export { SETUP_SECTION_IDS, hasSetupHelp } from './sections'
export { SetupHelpPanel } from './lazy-help-panel'
export { fillText } from './fill'
export { useSetupValues } from './use-setup-values'
