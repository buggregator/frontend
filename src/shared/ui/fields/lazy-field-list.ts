import { lazyWindow, warmUp } from '../../lib/lazy-window'

// The list is its own chunk: the first load does not carry it.
const load = () => import('./field-list.vue').then((m) => m.default)
export const FieldList = lazyWindow(load)
export const warmUpList = warmUp(load)
