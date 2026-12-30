import { computed, ref, shallowRef } from 'vue'

// The short notices of the app, drawn by the shell: one plain line, and above
// it the lines that offer something, «Undo». A plain notice never takes the
// place of an offer: that one goes by its own time, or when it is used.
export type ToastOffer = {
  id: number
  message: string
  label: string
  run: () => void
  // The time is over and nobody used it.
  onGone?: () => void
}

export const toastMessage = ref('')
// The newest last.
export const toastOffers = shallowRef<ToastOffer[]>([])
export const lastOffer = computed(() => toastOffers.value.at(-1) ?? null)

type Clock = { timer: ReturnType<typeof setTimeout> | null; lasts: number; end: () => void }
const NOTICE = 'notice'
const clocks = new Map<ToastOffer | typeof NOTICE, Clock>()
// The pointer and the focus: the time runs while neither is on the notices.
const holds = new Set<string>()

const stop = (clock?: Clock) => {
  if (clock?.timer) clearTimeout(clock.timer)
}
const start = (clock: Clock) => {
  stop(clock)
  clock.timer = holds.size ? null : setTimeout(clock.end, clock.lasts)
}
const setClock = (key: ToastOffer | typeof NOTICE, lasts: number, end: () => void) => {
  stop(clocks.get(key))
  const clock = { timer: null, lasts, end }
  clocks.set(key, clock)
  start(clock)
}
const dropClock = (key: ToastOffer | typeof NOTICE) => {
  stop(clocks.get(key))
  clocks.delete(key)
}

export function showToast(message: string, duration = 2000) {
  toastMessage.value = message
  setClock(NOTICE, duration, () => {
    dropClock(NOTICE)
    toastMessage.value = ''
  })
}

// What the server still does, a line for each thing: it stays until the end,
// whatever that is, and is not shown for what is over in a moment.
const waits = shallowRef<{ message: string }[]>([])
export const waitLines = computed(() => [...new Set(waits.value.map(({ message }) => message))])

export const WAIT_SHOWN_AFTER_MS = 1000

export const showWhile = async <T>(message: string, work: Promise<T>): Promise<T> => {
  const wait = { message }
  const timer = setTimeout(() => { waits.value = [...waits.value, wait] }, WAIT_SHOWN_AFTER_MS)
  try {
    return await work
  } finally {
    clearTimeout(timer)
    waits.value = waits.value.filter((w) => w !== wait)
  }
}

// The line goes, nobody is told. False: it was gone already.
export const dropOffer = (offer: ToastOffer) => {
  if (!toastOffers.value.includes(offer)) return false
  dropClock(offer)
  toastOffers.value = toastOffers.value.filter((o) => o !== offer)
  // What had the pointer or the focus is gone, and says nothing of leaving.
  if (holds.size) {
    holds.clear()
    clocks.forEach(start)
  }
  return true
}

// Also for one that is on screen: it is said anew and its time starts again.
export const showOffer = (offer: ToastOffer, duration: number) => {
  toastOffers.value = [...toastOffers.value.filter((o) => o !== offer), offer]
  setClock(offer, duration, () => {
    if (dropOffer(offer)) offer.onGone?.()
  })
}

export const runOffer = (offer: ToastOffer | null = lastOffer.value) => {
  if (offer && dropOffer(offer)) offer.run()
}

export const holdToast = (by: 'pointer' | 'focus') => {
  holds.add(by)
  clocks.forEach((clock) => stop(clock))
}
// Then the time starts again.
export const releaseToast = (by: 'pointer' | 'focus') => {
  holds.delete(by)
  if (!holds.size) clocks.forEach(start)
}
