import { storeToRefs } from 'pinia'
import { computed, ref } from 'vue'
import { useEventsRequests, type FacetCounts } from '@/shared/lib/io'
import { useEventsStore } from '@/shared/stores'
import type { ListStatus } from '@/shared/ui'
import type { FilterState } from '@/shared/ui/fields/filter-bar'
import { facetFilters, withFacets } from './feed-facets'

// The feed's fields as filters of a bar, with the server's counts. They live
// in the events store, which mirrors them in the page address.
export const useFeedFacets = () => {
  const store = useEventsStore()
  const { filters } = storeToRefs(store)

  // Asked when a list opens (about a second on 100k events), not on every
  // event. The last counts stay while the new ones come.
  const { getFacets } = useEventsRequests()
  const counts = ref<FacetCounts>({})
  const status = ref<ListStatus>('ready')
  let seq = 0
  const load = async () => {
    const mine = ++seq
    status.value = Object.keys(counts.value).length ? 'ready' : 'loading'
    try {
      const data = await getFacets()
      if (mine !== seq) return
      counts.value = data
      status.value = 'ready'
    } catch {
      if (mine === seq) status.value = 'error'
    }
  }

  const facets = computed(() => facetFilters(filters.value, counts.value, status.value))
  const setFacets = (changed: Record<string, FilterState>) => {
    if (Object.keys(changed).length) store.setFilters(withFacets(filters.value, changed))
  }

  return { facets, setFacets, load }
}
