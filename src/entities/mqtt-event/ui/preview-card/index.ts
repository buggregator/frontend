import { defineAsyncComponent } from 'vue'

// Async: most feeds have no card of it, and the first load has no room for one.
export const PreviewCard = defineAsyncComponent(() => import('./preview-card.vue'))
