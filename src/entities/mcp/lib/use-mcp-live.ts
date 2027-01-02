import type { PublicationContext } from 'centrifuge'
import { onScopeDispose, watch } from 'vue'
import { guardHandler, useCentrifuge } from '@/shared/lib/io'
import { useEventsStore } from '@/shared/stores'
import type { McpCall, McpRunInfo } from '../types'

const DELAY_MS = 1000

type Handlers = {
  // Without it a call is one more reason to read all again.
  call?: (call: McpCall, run: McpRunInfo) => void
  // Read all again: calls were moved or cleared, too many came at once, the
  // connection was down, or the app was paused.
  changed: () => void
  // The project on screen; undefined: all of them.
  project: () => string | undefined
  // Other notices after which all is read again.
  also?: string[]
  // `changed` no more often than this.
  pause?: number
}

// The live notices of MCP calls; `changed` at most once a second, or a `pause`. While the
// app is paused nothing is told. Stops with the component.
export const useMcpLive = ({ call, changed, project, also = [], pause = DELAY_MS }: Handlers) => {
  const { centrifuge } = useCentrifuge()
  const store = useEventsStore()
  let timer: ReturnType<typeof setTimeout> | undefined
  let missed = false

  const schedule = () => {
    timer ??= setTimeout(() => {
      timer = undefined
      if (store.isPaused) missed = true
      else changed()
    }, pause)
  }
  watch(
    () => store.isPaused,
    () => {
      if (store.isPaused || !missed) return
      missed = false
      changed()
    }
  )

  const onPublication = guardHandler('publication', (ctx: PublicationContext) => {
    const { event, data } = ctx.data ?? {}
    if (event !== 'mcp.call' && event !== 'mcp.changed' && !also.includes(event)) return
    const only = project()
    const from = event === 'mcp.call' ? data?.call?.project : data?.project
    if (only && from && from !== only) return
    if (event !== 'mcp.call' || !call) schedule()
    else if (store.isPaused) missed = true
    else call(data.call, data.run)
  })
  const onConnected = guardHandler('connected', schedule)

  centrifuge.on('publication', onPublication)
  centrifuge.on('connected', onConnected)
  onScopeDispose(() => {
    centrifuge.removeListener('publication', onPublication)
    centrifuge.removeListener('connected', onConnected)
    clearTimeout(timer)
  })
}
