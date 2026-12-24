// Clears the server has not answered yet (use-events/use-clear.ts). Here alone,
// so that a store can wait for them too.
export type WaitingClear = {
  // Sends it now, once; done when the server has answered.
  send: () => Promise<void>
  // The page goes away: sends it without waiting.
  leave: () => void
}

export const waitingClears = new Set<WaitingClear>()

// Before a step that would change what they delete or who asks for it: an event
// taken out of favorites, a sign-out.
export const sendWaitingClears = async (): Promise<void> => {
  await Promise.all([...waitingClears].map((clear) => clear.send()))
}
