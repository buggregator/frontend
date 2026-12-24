import { ref, shallowRef } from 'vue'

// The one short notice of the app, drawn by the shell. It may offer an action,
// «Undo»: `onGone` is called when the line goes without it, by time or because
// another notice takes its place.
export type ToastAction = { label: string; run: () => void; onGone?: () => void }

export const toastMessage = ref('')
export const toastAction = shallowRef<ToastAction | null>(null)

let timer: ReturnType<typeof setTimeout> | null = null
let lasts = 0
// The pointer and the focus: the time runs while neither is on the notice.
const holds = new Set<string>()
// Said once the notice with an action is gone.
let next: { message: string; duration: number } | null = null

const stopTimer = () => {
  if (timer) clearTimeout(timer)
  timer = null
}

const close = () => {
  stopTimer()
  holds.clear()
  const action = toastAction.value
  toastMessage.value = ''
  toastAction.value = null
  return action
}

const sayNext = () => {
  if (!next || toastMessage.value) return
  const { message, duration } = next
  next = null
  showToast(message, duration)
}

const startTimer = () => {
  stopTimer()
  timer = setTimeout(() => {
    close()?.onGone?.()
    sayNext()
  }, lasts)
}

export function showToast(message: string, duration = 2000, action: ToastAction | null = null) {
  const replaced = close()
  toastMessage.value = message
  toastAction.value = action
  lasts = duration
  startTimer()
  replaced?.onGone?.()
}

// Does not take the place of an «Undo» that is still offered.
export const showToastAfterAction = (message: string, duration = 2000) => {
  if (!toastAction.value) return showToast(message, duration)
  next = { message, duration }
}

export const runToastAction = () => {
  close()?.run()
  sayNext()
}

// Its action no longer holds: the line goes, nobody is told.
export const dropToast = (action: ToastAction) => {
  if (toastAction.value !== action) return
  close()
  sayNext()
}

export const holdToast = (by: 'pointer' | 'focus') => {
  holds.add(by)
  stopTimer()
}
// Then its time starts again.
export const releaseToast = (by: 'pointer' | 'focus') => {
  holds.delete(by)
  if (toastMessage.value && !holds.size) startTimer()
}
