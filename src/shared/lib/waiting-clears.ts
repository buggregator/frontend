// Clears the server has not answered yet (use-events/use-clear.ts). Here alone,
// so that a store can wait for them too.
export type WaitingClear = {
  // It names what it takes: favorites are not in it, whatever becomes one or
  // stops being one meanwhile.
  isByIds?: boolean
  // Sends it now, once; done when the server has answered.
  send: () => Promise<void>
  // The page goes away: sends it without waiting.
  leave: () => void
}

export const waitingClears = new Set<WaitingClear>()

const sendThose = async (clears: WaitingClear[]): Promise<void> => {
  await Promise.all(clears.map((clear) => clear.send()))
}

// A request is with the server long before this, its answer may take a minute.
const SENT_MS = 5000

// Before a sign-out: it changes who asks. Not until a long clear is over.
export const sendWaitingClears = async (): Promise<void> => {
  let timer: ReturnType<typeof setTimeout> | undefined
  const sent = new Promise<void>((resolve) => { timer = setTimeout(resolve, SENT_MS) })
  await Promise.race([sendThose([...waitingClears]), sent])
  clearTimeout(timer)
}

// Before an event is taken out of favorites: a clear would take it too.
export const sendClearsOfFavorites = () => sendThose([...waitingClears].filter((c) => !c.isByIds))
