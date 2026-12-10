import { defineAsyncComponent } from 'vue'

// Async: only the Sentry exceptions page shows it; its CSS stays out of the
// first load.
export const SentryNoExceptions = defineAsyncComponent(() => import('./sentry-no-exceptions.vue'))
