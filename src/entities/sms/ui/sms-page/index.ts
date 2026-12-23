import { defineAsyncComponent } from 'vue'

// Async: the phones and their styles stay out of the first load (CSS budget).
export const SmsPage = defineAsyncComponent(() => import('./sms-page.vue'))
