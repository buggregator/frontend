import { isTextFieldFocused } from '../use-keyboard-nav'

// The keys of a page that opens a window whose code is still on its way: none
// of them is for the page.

// AltGr reads as Ctrl+Alt on Windows, but types a character.
const hasModifier = (e: KeyboardEvent) =>
  (e.ctrlKey || e.metaKey || e.altKey) && !e.getModifierState('AltGraph')
// F5, F12: the browser's.
const isForBrowser = (e: KeyboardEvent) => hasModifier(e) || /^F\d+$/.test(e.key)

// As long as a person who types makes no pause.
const PAUSE_MS = 1000

type Listeners = { key: (e: KeyboardEvent) => void; pointer: (e: PointerEvent) => void }

// Before anything else on the page. Returns the way to let go.
const listen = ({ key, pointer }: Listeners) => {
  const onKeydown = (e: KeyboardEvent) => {
    if (isForBrowser(e)) return
    e.preventDefault()
    e.stopImmediatePropagation()
    key(e)
  }
  window.addEventListener('keydown', onKeydown, true)
  window.addEventListener('pointerdown', pointer, true)
  return () => {
    window.removeEventListener('keydown', onKeydown, true)
    window.removeEventListener('pointerdown', pointer, true)
  }
}

let stopSwallowing = () => {}
// The window did not come, but the person is still typing for it.
export const swallowUntilPause = () => {
  stopSwallowing()
  let timer: ReturnType<typeof setTimeout>
  const stop = () => {
    clearTimeout(timer)
    release()
  }
  const wait = () => {
    clearTimeout(timer)
    timer = setTimeout(stop, PAUSE_MS)
  }
  const release = listen({ key: (e) => (e.key === 'Escape' ? stop() : wait()), pointer: stop })
  stopSwallowing = stop
  wait()
}

// `giveUp(false)`: the person went elsewhere, the focus is theirs.
type Waiting = { giveUp: (refocus: boolean) => void }
let waiting: Waiting | null = null

/** One window at a time: the one asked for last. */
export const giveUpOthers = () => {
  stopSwallowing()
  waiting?.giveUp(false)
}

export const holdKeys = (giveUp: Waiting['giveUp']) => {
  const own = { giveUp }
  waiting = own
  let typed = ''
  // A text field opens nothing by a click: that one is to go on typing there.
  const opener = document.activeElement === document.body || isTextFieldFocused() ? null : document.activeElement

  const release = listen({
    key: (e) => {
      if (e.key === 'Escape') giveUp(true)
      else if (e.key === 'Backspace') typed = typed.slice(0, -1)
      else if (e.key.length === 1) typed += e.key
    },
    // On what opened it: that click closes it by itself.
    pointer: (e) => !opener?.contains(e.target as Node) && giveUp(false)
  })

  return {
    text: () => typed,
    release: () => {
      release()
      if (waiting === own) waiting = null
    }
  }
}
