import { watch } from 'vue'
import { SETTINGS_ITEMS } from '@/shared/constants'
import { logger } from '@/shared/lib/logger'
import { setShell, type Shell } from '@/shared/lib/shell'
import { useLookStore } from '@/shared/stores'
import type { Look } from '@/shared/stores/look'

// The shell of each look, a chunk of its own: only the chosen one is loaded.
const today = (): Promise<Shell> =>
  import('@/widgets/ui/shell-today').then((m) => ({
    component: m.ShellToday,
    feed: m.LayoutPreviewEvents
  }))

const calm = (): Promise<Shell> =>
  import('@/widgets/ui/shell-calm').then((m) => ({
    component: m.ShellCalm,
    feed: m.LayoutPreviewEvents,
    navVariant: 'a',
    hiddenSettings: [SETTINGS_ITEMS.navVariant.id, SETTINGS_ITEMS.pinHeader.id],
    pageName: (id) => m.calmName(id as Parameters<typeof m.calmName>[0]).name
  }))

const desk = (): Promise<Shell> =>
  import('@/widgets/ui/shell-desk').then((m) => ({
    component: m.ShellDesk,
    root: m.DeskRoot,
    feed: m.DeskFeed,
    event: m.DeskEvent,
    hasViewTabs: true,
    // The line of words over the head of the page.
    above: 32,
    navVariant: 'a',
    // Its menu shows only what is new.
    hiddenSettings: [
      SETTINGS_ITEMS.navVariant.id,
      SETTINGS_ITEMS.pinHeader.id,
      SETTINGS_ITEMS.eventCounts.id
    ],
    pageName: (id) => m.deskName(id as Parameters<typeof m.deskName>[0])
  }))

const SHELLS: Record<Look, () => Promise<Shell>> = {
  today,
  a: calm,
  b: desk
}

// The last look asked for wins, however long its shell takes.
let asked: Look | undefined

export const loadShell = async (look: Look) => {
  asked = look
  try {
    const shell = await SHELLS[look]()
    if (asked === look) setShell(shell)
  } catch (error) {
    // The shell on screen stays; with none, a page shows without a menu.
    logger(['UI: Failed to load the shell of the look', error])
  }
}

// Before the first page: no other shell may flash.
export const startShell = () => loadShell(useLookStore().look)

// The person picks another look, or their synced settings bring one.
export const useShellOfLook = () => {
  const store = useLookStore()
  watch(() => store.look, loadShell)
}
