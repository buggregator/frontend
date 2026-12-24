import { watch, type Ref } from 'vue'

// A row of a list that moves itself keeps the keyboard focus. Vue moves its
// element in the page, and the browser drops the focus of a moved element.
// `hold()` when the move is asked for; the focus comes back once `order` has
// changed, to `fallback` when the button is off at the end of the list.
export const useMovedFocus = (order: () => number, fallback: Readonly<Ref<HTMLElement | null>>) => {
  let held: HTMLElement | null = null

  watch(
    order,
    () => {
      const el = held
      held = null
      const now = document.activeElement
      // The person has gone elsewhere in the meantime.
      if (!el || (now && now !== document.body && now !== el)) return
      if (!el.matches(':disabled')) el.focus()
      if (el.matches(':disabled') || document.activeElement !== el) fallback.value?.focus()
    },
    { flush: 'post' }
  )

  return {
    hold: () => {
      held = document.activeElement as HTMLElement | null
    }
  }
}
