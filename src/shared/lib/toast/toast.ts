import { ref, shallowRef } from 'vue'

// The one short notice of the app, drawn by the shell. It may offer an action,
// «Undo»: `onGone` is called when the line goes without it, by time or because
// another notice takes its place.
export type ToastAction = { label: string; run: () => void; onGone?: () => void }

export const toastMessage = ref('')
export const toastAction = shallowRef<ToastAction | null>(null)

let timer: ReturnType<typeof setTimeout> | null = null
let lasts = 0

const stopTimer = () => {
  if (timer) clearTimeout(timer)
  timer = null
}

const close = () => {
  stopTimer()
  const action = toastAction.value
  toastMessage.value = ''
  toastAction.value = null
  return action
}

const startTimer = () => {
  stopTimer()
  timer = setTimeout(() => close()?.onGone?.(), lasts)
}

export function showToast(message: string, duration = 2000, action: ToastAction | null = null) {
  const replaced = close()
  toastMessage.value = message
  toastAction.value = action
  lasts = duration
  startTimer()
  replaced?.onGone?.()
}

export const runToastAction = () => close()?.run()

// While the pointer or the focus is on the notice it stays; then its time
// starts again.
export const holdToast = stopTimer
export const releaseToast = () => {
  if (toastMessage.value) startTimer()
}
