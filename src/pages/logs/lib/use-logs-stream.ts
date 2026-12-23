import { storeToRefs } from 'pinia'
import { getCurrentScope, onScopeDispose, watch } from 'vue'
import type { Monolog } from '@/entities/monolog'
import { onSentryEvent } from '@/entities/sentry/lib'
import { useEventsStore } from '@/shared/stores'
import { EventTypes, type ServerEvent } from '@/shared/types'
import { fromMonologEvent, logKey, type LogLine } from './log-line'

type Options = {
  // New lines of the project to show, oldest first (the page keeps those
  // that match and refreshes its counts).
  onLines: (lines: LogLine[]) => void
  // The Sentry and OTel lines that came since (a `sentry.stored` notice of
  // kind log carries no rows), oldest first.
  fetchFresh?: () => Promise<LogLine[]>
}

// Live lines of every source: Monolog records over the WebSocket (the events
// store's `addList`), Sentry and OTel logs fetched on their notice. Live,
// they go straight to the page; while the app is paused, they wait here.
export const useLogsStream = ({ onLines, fetchFresh }: Options) => {
  const eventsStore = useEventsStore()
  const { activeProjectKey, isPaused } = storeToRefs(eventsStore)

  // Newest first.
  let buffer: LogLine[] = []

  // Lines oldest first.
  const receive = (lines: LogLine[]) => {
    if (!lines.length) return
    if (isPaused.value) {
      const known = new Set(buffer.map(logKey))
      const fresh = lines.filter((l) => {
        const key = logKey(l)
        if (known.has(key)) return false
        known.add(key)
        return true
      })
      buffer = [...fresh.reverse(), ...buffer]
    } else {
      onLines(lines)
    }
  }

  const fromSocket = (events: ServerEvent<unknown>[]) => {
    const project = activeProjectKey.value
    receive(
      events
        .filter(
          (e): e is ServerEvent<Monolog> =>
            e.type === EventTypes.Monolog &&
            !!e.payload &&
            (!project || !e.project || e.project === project)
        )
        .map(fromMonologEvent)
    )
  }

  let stopped = false
  const stopStore = eventsStore.$onAction(({ name, args, after }) => {
    if (name !== 'addList') return
    const events = args[0] as ServerEvent<unknown>[]
    after(() => fromSocket(events))
  })
  const stop = () => {
    stopped = true
    stopStore()
  }
  if (getCurrentScope()) onScopeDispose(stop)

  if (fetchFresh) {
    onSentryEvent(() => {
      fetchFresh()
        .then((lines) => {
          if (!stopped) receive(lines)
        })
        // A missed refetch is made up by the next notice or a reload.
        .catch(() => {})
    }, ['log'])
  }

  // Resume: what waited goes on screen first.
  watch(isPaused, (paused) => {
    if (paused) return
    const waiting = buffer
    buffer = []
    if (waiting.length) onLines([...waiting].reverse())
  })

  // A new list replaces the screen (filters, project): the buffer goes too.
  const clearBuffer = () => (buffer = [])

  return { clearBuffer, stop }
}
