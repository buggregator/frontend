import type { Ref } from 'vue'
import { useMcpApi, useMcpLive } from '@/entities/mcp'
import { useOpened } from '@/shared/lib/opened'

// What the server sends may come later than the call itself.
export const ARRIVALS = ['event.received', 'sentry.stored']

/** What happened inside the server during a call, read again as more of it comes. */
export const useCallInside = (id: Ref<string>, project: Ref<string | undefined>) => {
  const opened = useOpened(id, useMcpApi().inside)
  useMcpLive({
    call: (call) => {
      if (call.id === id.value) opened.refresh()
    },
    changed: opened.refresh,
    project: () => project.value,
    also: ARRIVALS
  })
  return opened
}
