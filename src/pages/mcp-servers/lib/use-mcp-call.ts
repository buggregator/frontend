import type { Ref } from 'vue'
import { useMcpApi, type McpCall } from '@/entities/mcp'
import { useOpened } from '@/shared/lib/opened'

/** The open call. `put`: a live notice of a call, read again when it is this one. */
export const useMcpCall = (id: Ref<string>) => {
  const opened = useOpened(id, useMcpApi().call)
  const { detail, refresh } = opened

  const put = (call: McpCall) => {
    if (call.id !== id.value) return
    if (detail.value) detail.value = { ...detail.value, call }
    refresh()
  }

  return { ...opened, put }
}
