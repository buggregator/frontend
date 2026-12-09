import { defineAsyncComponent } from 'vue'

// Async: its code and CSS load with the first marked mail, not with the app
// (first-load budget, #531).
export const SmtpRejectLabel = defineAsyncComponent(() => import('./smtp-reject-label.vue'))
