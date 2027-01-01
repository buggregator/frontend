import { computed, reactive, watch, type Ref } from 'vue'
import type { McpHeaders } from '@/entities/mcp'

/** A key the person types for a server: it goes with a request and is forgotten with the page or the server. */
export const useServerKey = (serverId: Ref<string>) => {
  // place: beside what needs it, the list or the call.
  const empty = { isOpen: false, place: 'call' as 'list' | 'call', name: 'Authorization', value: '' }
  const key = reactive({ ...empty })
  const set = (patch: Partial<typeof empty>) => Object.assign(key, patch)
  watch(serverId, () => set(empty))

  const headers = computed<McpHeaders | undefined>(() => {
    const name = key.name.trim()
    const value = key.value.trim()
    return key.isOpen && name && value ? { [name]: value } : undefined
  })
  return { key, headers, set }
}
export type ServerKey = ReturnType<typeof useServerKey>
