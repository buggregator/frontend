import { onMounted, type Ref } from 'vue'

// A server that hangs answers later than that; then the person is elsewhere.
const WAIT_MS = 60_000

let retried: { title: string; at: number } | null = null

/**
 * «Try again» goes away while the list loads, and the focus with it. When the
 * same panel is back, its button has the focus again, unless the person took it
 * elsewhere.
 */
export const useRetriedFocus = (panel: Ref<HTMLElement | null>, title: () => string) => {
  onMounted(() => {
    if (!retried || retried.title !== title()) return
    const isRecent = Date.now() - retried.at < WAIT_MS
    retried = null
    const now = document.activeElement
    if (!isRecent || (now && now !== document.body)) return
    panel.value?.querySelector<HTMLElement>('.status-panel__action')?.focus({ preventScroll: true })
  })

  return { hold: () => { retried = { title: title(), at: Date.now() } } }
}
