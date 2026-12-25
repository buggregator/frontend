import { defineAsyncComponent } from 'vue'

// Loaded when their tab opens: flame-chart-js and the layout of the calls stay out of the first load.
export const TraceFlameGraph = defineAsyncComponent(() => import('./trace-flame-graph.vue'))
export const TraceCallGraph = defineAsyncComponent(() => import('./trace-call-graph.vue'))
export const TraceInsight = defineAsyncComponent(() => import('./trace-insight.vue'))
export const TraceSequence = defineAsyncComponent(() => import('./trace-sequence.vue'))
export const TraceSpanRelated = defineAsyncComponent(() => import('./trace-span-related.vue'))
