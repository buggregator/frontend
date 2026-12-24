import { watch } from 'vue'
import { LOOK_SKINS, useLookStore } from '@/shared/stores/look'
import { showIconSet } from '@/shared/ui/icon-svg'

// The icons follow the skin of the look. Resolves when the icons of the first
// look are on: main.ts waits for it, so the page never shows the other set first.
export const useLookIcons = (): Promise<void> => {
  const lookStore = useLookStore()
  watch(
    () => LOOK_SKINS[lookStore.look],
    (skin) => void showIconSet(skin)
  )
  return showIconSet(LOOK_SKINS[lookStore.look])
}
