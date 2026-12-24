import { watch } from 'vue'

// An editor beside a list that is no dialog: once it is closed, the focus goes
// back to what opened it, unless the person took it elsewhere. `open`: what is
// open, null for nothing; another value is another rule opened over it.
export const useReturnFocus = (open: () => unknown) => {
  // The last one still on the page counts: a button of the editor is gone with it.
  let openers: HTMLElement[] = []

  // At once: the editor may take the focus as it opens.
  watch(
    open,
    (value) => {
      const active = document.activeElement
      if (value !== null && active instanceof HTMLElement && active !== document.body) openers.push(active)
    },
    { flush: 'sync' }
  )

  // Once the editor is off the page.
  watch(
    open,
    (value) => {
      if (value !== null) return
      const from = openers
      openers = []
      const now = document.activeElement
      if (now && now !== document.body) return
      from.filter((el) => el.isConnected).at(-1)?.focus()
    },
    { flush: 'post' }
  )
}
