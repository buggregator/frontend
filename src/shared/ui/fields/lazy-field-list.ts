import { defineAsyncComponent } from 'vue'

// The list is its own chunk: the first load does not carry it.
const load = () => import('./field-list.vue')
export const FieldList = defineAsyncComponent(load)
// Fetched when the pointer or the focus gets to a field, before the click. A
// failure here is no error yet: opening asks again.
export const warmUpList = () => void load().catch(() => {})
