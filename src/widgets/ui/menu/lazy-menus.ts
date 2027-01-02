import { lazyWindow, warmUp } from '@/shared/lib/lazy-window'

// The two menus of every look in chunks of their own: nobody opens them before
// the first page is there. What opens one warms it up under the pointer or focus.
const loadProjects = () => import('./project-menu.vue').then((m) => m.default)
const loadUser = () => import('./user-menu.vue').then((m) => m.default)

export const ProjectMenu = lazyWindow(loadProjects)
export const UserMenu = lazyWindow(loadUser)
export const warmUpProjects = warmUp(loadProjects)
export const warmUpUser = warmUp(loadUser)
