import { defineAsyncComponent } from 'vue'

// Async: only the Traces pages show it; its CSS stays out of the first load
// (the feed imports this entity's barrel).
export const TraceTable = defineAsyncComponent(() => import('./trace-table.vue'))
