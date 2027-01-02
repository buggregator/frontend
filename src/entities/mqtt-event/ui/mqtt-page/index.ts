import { defineAsyncComponent } from 'vue'

// Async: out of the first load, as the card.
export const MqttPage = defineAsyncComponent(() => import('./mqtt-page.vue'))
