import { defineAsyncComponent } from 'vue'

// Its own chunk: only the page of a caught request has it.
export const MakeCard = defineAsyncComponent(() => import('./make-card.vue'))
