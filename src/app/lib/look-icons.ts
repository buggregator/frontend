import { watch } from 'vue'
import { LOOK_SKINS, useLookStore } from '@/shared/stores/look'
import { showIconSet } from '@/shared/ui/icon-svg'

// The page waits this long for its icons; later they still go on, once there.
const WAIT_MS = 1000

// The icons follow the skin of the look. Resolves when the icons of the first
// look are on, or are too slow: main.ts waits for it, so the page does not
// start with the other set.
export const useLookIcons = (): Promise<void> => {
  const lookStore = useLookStore()
  watch(
    () => LOOK_SKINS[lookStore.look],
    (skin) => void showIconSet(skin)
  )
  return Promise.race([
    showIconSet(LOOK_SKINS[lookStore.look]),
    new Promise<void>((resolve) => setTimeout(resolve, WAIT_MS))
  ])
}
