import { defineAsyncComponent } from 'vue'

// Its own chunk: the feed is in the first load, the tabs of one type are not.
export const SmtpSectionTabs = defineAsyncComponent(() => import('./smtp-section-tabs.vue'))
