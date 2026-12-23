import { computed } from 'vue'
import { useRoute, useRouter, type LocationQueryRaw } from 'vue-router'

// The plain filters of a page in its URL (?queue=mail&status=failed): each
// key holds a list of values, the page's other keys stay. All keys of one
// change are written at once.
export const useQueryFilters = <K extends string>(keys: readonly K[]) => {
  const route = useRoute()
  const router = useRouter()

  const values = computed(() => {
    const read = (key: K) =>
      [route?.query[key] ?? []].flat().filter((v): v is string => typeof v === 'string' && v !== '')
    return Object.fromEntries(keys.map((k) => [k, read(k)])) as Record<K, string[]>
  })

  // A change on its way: the next one of the same tick builds on it, not on
  // the address it is about to replace.
  let pending: LocationQueryRaw | null = null

  const setValues = async (patch: Partial<Record<K, string[]>>) => {
    const query: LocationQueryRaw = { ...(pending ?? route.query) }
    for (const [key, list] of Object.entries(patch) as [K, string[]][]) {
      if (list.length) query[key] = list.length === 1 ? list[0] : list
      else delete query[key]
    }
    pending = query
    await router.replace({ query, hash: route.hash })
    if (pending === query) pending = null
  }

  return { values, setValues }
}
