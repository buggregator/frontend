import { defineStore } from 'pinia'
import { LocalStorageKeys } from '../../types'
import { LOOK_DEFAULT, LOOK_SKINS, LOOKS, type Look } from './constants'

const isLook = (value: unknown): value is Look => LOOKS.includes(value as Look)

// null: nothing stored, or a look this version does not know.
const getStoredLook = (): Look | null => {
  try {
    const stored = window.localStorage.getItem(LocalStorageKeys.Look)
    return isLook(stored) ? stored : null
  } catch {
    return null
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
  state: () => {
    const stored = getStoredLook()
    // chosen: by the person, not the default.
    return { look: stored ?? LOOK_DEFAULT, isChosen: stored !== null }
  },
  getters: {
    // A new look the person did not ask for: it says so, and how to go back.
    // Never while the default is the look everybody knows.
    isNoteDue: ({ look, isChosen }) => !isChosen && look !== 'today'
  },
  actions: {
    setLook(look: Look) {
      this.look = look
      this.isChosen = true
      setStoredLook(look)
      applyLook(look)
    },
    // Shown, not written back: a missing key stays missing, so the person
    // follows the default.
    reloadStoredLook() {
      const stored = getStoredLook()
      this.look = stored ?? LOOK_DEFAULT
      this.isChosen = stored !== null
      applyLook(this.look)
    }
  }
})
