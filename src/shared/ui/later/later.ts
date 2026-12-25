import { defineComponent, h, shallowRef, type Component } from 'vue'
import { logger } from '../../lib/logger'
import { StatusPanel } from '../status-panel'

// Vite asks for a stylesheet once: one that failed stays a dead link, and the
// part would come without its styles.
// Chrome gives a failed link a sheet, but one whose rules cannot be read.
const isDead = ({ sheet }: HTMLLinkElement) => {
  try {
    return !sheet?.cssRules
  } catch {
    return true
  }
}
const reviveStyles = () =>
  Promise.all(
    [...document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')]
      .filter(isDead)
      .map(
        (dead) =>
          new Promise<void>((done, fail) => {
            const link = dead.cloneNode() as HTMLLinkElement
            link.onload = () => done()
            link.onerror = () => fail(new Error(`No styles: ${link.href}`))
            dead.replaceWith(link)
          })
      )
  )

/**
 * A big part of the page in a chunk of its own, loaded after the first page. One
 * that does not load says so and can be asked for again: defineAsyncComponent
 * tries once and keeps the failure.
 */
export const later = (load: () => Promise<{ default: Component }>, Loading: Component, title: string) => {
  const loaded = shallowRef<Component>()
  const failed = shallowRef(false)
  const ask = async () => {
    const isAgain = failed.value
    failed.value = false
    try {
      if (isAgain) await reviveStyles()
      loaded.value = (await load()).default
    } catch (error) {
      logger([`UI: ${title}`, error])
      failed.value = true
    }
  }
  return defineComponent({
    inheritAttrs: false,
    setup(_, { attrs, slots }) {
      if (!loaded.value) ask()
      return () => {
        if (loaded.value) return h(loaded.value, attrs, slots)
        if (!failed.value) return h(Loading)
        return h(StatusPanel, {
          tone: 'error',
          title,
          text: 'A part of the page did not arrive. If it fails again, reload the page: the server may have been updated.',
          actionLabel: 'Try again',
          onAction: ask
        })
      }
    }
  })
}
