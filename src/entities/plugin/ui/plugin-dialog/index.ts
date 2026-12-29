import { defineAsyncComponent } from 'vue'

// Their own chunk: a request that nobody makes a card of does not load them.
export const PluginMakeDialog = defineAsyncComponent(() => import('./plugin-make-dialog.vue'))
export const PluginPortDialog = defineAsyncComponent(() => import('./plugin-port-dialog.vue'))
export const PluginEditDialog = defineAsyncComponent(() => import('./plugin-edit-dialog.vue'))
