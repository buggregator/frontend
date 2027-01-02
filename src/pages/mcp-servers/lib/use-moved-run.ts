import { watch, type Ref } from 'vue'
import { useMcpApi, type McpTimeline } from '@/entities/mcp'

type Opened = { detail: Ref<McpTimeline | null>; isDeleted: Ref<boolean> }

/**
 * The calls of a run may turn out to belong to a question: they move to its run,
 * and this one goes. `moved` gets the run they are in now, «» when they are gone too.
 */
export const useMovedRun = (shownId: Ref<string>, { detail, isDeleted }: Opened, moved: (to: string) => void) => {
  const api = useMcpApi()
  let last = { run: '', call: '' }

  watch(detail, (now) => {
    const call = now?.rows.find((row) => row.call_id)?.call_id
    if (now && call) last = { run: now.run.id, call }
  })
  watch(isDeleted, async (isGone) => {
    const gone = shownId.value
    if (!isGone) return
    // Never on screen: nobody knows its calls.
    if (last.run !== gone) return moved('')
    const now = await api.call(last.call).then(({ call }) => call.run_id, () => '')
    if (shownId.value === gone) moved(now === gone ? '' : now)
  })
}
