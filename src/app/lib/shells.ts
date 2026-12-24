import { watch } from 'vue'
import { logger } from '@/shared/lib/logger'
import { setShell, type Shell } from '@/shared/lib/shell'
import { useLookStore } from '@/shared/stores'
import type { Look } from '@/shared/stores/look'

// The shell of each look, a chunk of its own: only the chosen one is loaded.
const today = (): Promise<Shell> =>
  import('@/widgets/ui/shell-today').then((m) => ({ component: m.ShellToday }))

const SHELLS: Record<Look, () => Promise<Shell>> = {
  today,
  // Until their own shells are built, both wear today's.
  a: today,
  b: today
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
