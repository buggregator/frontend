import { computed } from 'vue'
import { useRoute, useRouter, type LocationQueryRaw } from 'vue-router'
import type { McpListKind } from '@/entities/mcp'

const KINDS: McpListKind[] = ['tools', 'resources', 'prompts']

/** What the page of tools shows, in the address: whose, which list, and what is open from it. */
export const useToolsQuery = () => {
  const route = useRoute()
  const router = useRouter()

  const read = (key: string) => {
    const value = route.query[key]
    return typeof value === 'string' ? value : ''
  }
  const serverId = computed(() => read('server'))
  const kind = computed(() => KINDS.find((k) => k === read('kind')) ?? 'tools')
  const name = computed(() => read('name'))

  const withQuery = (patch: LocationQueryRaw) => ({
    query: Object.fromEntries(Object.entries({ ...route.query, ...patch }).filter(([, v]) => v))
  })
  // The address may not name the server yet: a link to a tool always does.
  const linkTo = (server: string, id: string) => ({ ...withQuery({ server, name: id }), replace: !!name.value })

  return {
    serverId, kind, name, linkTo,
    pickServer: (server: string) => router.replace({ query: { server } }),
    pickKind: (server: string, to: McpListKind) => router.replace({ query: { server, ...(to !== 'tools' && { kind: to }) } }),
    close: () => router.replace(withQuery({ name: '' }))
  }
}
