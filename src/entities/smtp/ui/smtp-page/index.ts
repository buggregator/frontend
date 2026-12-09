import { defineAsyncComponent } from 'vue'

// Async: the feed imports '@/entities/smtp' for its preview card, and a static
// re-export kept the mail page's CSS in the first load (budget, #9136). Its
// code and CSS now load with the event page.
export const SmtpPage = defineAsyncComponent(() => import('./smtp-page.vue'))
