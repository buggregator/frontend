const MAX_FRAMES = 30
const STILL_FRAMES = 3
const frame = () => new Promise(requestAnimationFrame)
const intoView = (el: HTMLElement) => el.scrollIntoView?.({ block: 'nearest' })

/**
 * Scrolls a virtual list to a row. `scrollTo`: jumps to where the row is
 * thought to be. Heights of rows that were never on screen are a guess, so the
 * row moves while those around it are measured: it is followed until it rests.
 */
export const useReveal = (scrollTo: (id: string) => Promise<void>) => {
  let last = 0
  const reveal = async (id: string) => {
    const own = ++last
    let top: number | undefined
    for (let i = 0, still = 0; i < MAX_FRAMES && still < STILL_FRAMES && own === last; i++) {
      const el = document.getElementById(id)
      if (el) {
        intoView(el)
        const now = el.getBoundingClientRect().top
        still = now === top ? still + 1 : 0
        top = now
      } else {
        await scrollTo(id)
      }
      await frame()
    }
  }
  /** For the keys: a row that is drawn already is measured, no need to wait. */
  const revealAtOnce = async (id: string) => {
    const el = document.getElementById(id)
    if (!el) return reveal(id)
    last++
    intoView(el)
  }
  return { reveal, revealAtOnce }
}
