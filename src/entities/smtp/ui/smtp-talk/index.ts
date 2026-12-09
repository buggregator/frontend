import { defineAsyncComponent } from 'vue'

// Async: only the Rules editor and a refused mail's page show it (first-load
// budget, #531).
export const SmtpTalk = defineAsyncComponent(() => import('./smtp-talk.vue'))
