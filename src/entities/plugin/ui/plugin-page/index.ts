import { defineAsyncComponent } from 'vue'

export const PluginPage = defineAsyncComponent(() => import('./plugin-page.vue'))
