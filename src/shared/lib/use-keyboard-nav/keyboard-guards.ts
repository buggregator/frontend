// Shortcuts are single keys. A key held with Ctrl, Alt or Cmd belongs to the
// browser or the OS (Ctrl+X, Ctrl+S, Alt+1…), never to us. Shift stays: `?`.
export const hasCommandModifier = (e: KeyboardEvent): boolean =>
  e.ctrlKey || e.metaKey || e.altKey

const TEXT_FIELDS = new Set(['input', 'textarea', 'select'])
const CONTROLS = new Set(['button', 'a', 'summary'])

// A checkbox or a switch takes no text: to the keys it is a button.
const isCheckbox = (el: Element) => el.matches('input[type="checkbox"]')

export const isTextFieldFocused = (): boolean => {
  const active = document.activeElement
  if (!active || isCheckbox(active)) return false
  return TEXT_FIELDS.has(active.tagName.toLowerCase()) || (active as HTMLElement).isContentEditable
}

// Enter on a focused button or link must press it, not open the selected event.
export const isControlFocused = (): boolean => {
  const active = document.activeElement
  if (!active) return false
  return (
    CONTROLS.has(active.tagName.toLowerCase()) ||
    active.getAttribute('role') === 'button' ||
    isCheckbox(active)
  )
}

// A modal dialog (aria-modal) is open: keys belong to it, not to the page behind.
export const isModalOpen = (): boolean => document.querySelector('[aria-modal="true"]') !== null
