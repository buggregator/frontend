import { shallowRef } from 'vue'

// Where the person left the list for a chat: its chats for the arrows of the
// chat page, and the place to come back to.
export type ListVisit = {
  // The filters and the project it was of.
  key: string
  chatIds: string[]
  // The chat open now: the arrows move it.
  chatId: string
  scrollTop: number
  // The person comes from the chat page.
  isReturning: boolean
}

export const listVisit = shallowRef<ListVisit | null>(null)

export const updateVisit = (patch: Partial<ListVisit>) => {
  if (listVisit.value) listVisit.value = { ...listVisit.value, ...patch }
}

// Once, and only for the same list.
export const takeVisit = (key: string) => {
  const visit = listVisit.value
  if (!visit?.isReturning || visit.key !== key) return null
  updateVisit({ isReturning: false })
  return visit
}
