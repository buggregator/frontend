import { defineStore } from 'pinia'
import { LocalStorageKeys } from '../../types'
import { LOOK_DEFAULT, LOOK_SKINS, LOOKS, type Look } from './constants'

const isLook = (value: unknown): value is Look => LOOKS.includes(value as Look)

// Nothing stored, or a look this version does not know: the default.
const getStoredLook = (): Look => {
  try {
    const stored = window.localStorage.getItem(LocalStorageKeys.Look)
    return isLook(stored) ? stored : LOOK_DEFAULT
  } catch {
    return LOOK_DEFAULT
  }
}

const setStoredLook = (look: Look) => {
  try {
    window.localStorage.setItem(LocalStorageKeys.Look, look)
  } catch {
    // Storage blocked: the choice lasts until the page reloads.
  }
}

// index.html does the same before the first paint.
const applyLook = (look: Look) => {
  document.documentElement.dataset.skin = LOOK_SKINS[look]
}

// Only src/app, the shells and the choice in Settings may use this store:
// everything else is coloured by the skin and does not know the look
// (ESLint rule no-look).
export const useLookStore = defineStore('lookStore', {
  state: () => ({ look: getStoredLook() }),
  actions: {
    setLook(look: Look) {
      this.look = look
      setStoredLook(look)
      applyLook(look)
    },
    // Shown, not written back: a missing key stays missing, so the person
    // follows the default.
    reloadStoredLook() {
      this.look = getStoredLook()
      applyLook(this.look)
    }
  }
})
