import { defineAsyncComponent } from 'vue'

// Loaded with the first list of log lines: the Logs page or a trace's logs.
export const LogLineRow = defineAsyncComponent(() => import('./log-line-row.vue'))
export const LogLineDetails = defineAsyncComponent(() => import('./log-line-details.vue'))
