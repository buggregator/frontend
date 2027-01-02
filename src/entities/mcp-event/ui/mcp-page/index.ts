import { defineAsyncComponent } from 'vue'

// Async: out of the first load, as the card.
export const McpPage = defineAsyncComponent(() => import('./mcp-page.vue'))
