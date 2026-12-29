import { defineAsyncComponent } from 'vue'

// Its own chunk: the feed is in the first load, the tabs of one type are not.
export const HttpSectionTabs = defineAsyncComponent(() => import('./http-section-tabs.vue'))
