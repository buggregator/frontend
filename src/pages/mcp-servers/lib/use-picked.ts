import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'

/** What is open on a page with a list, by one word of the address. */
export const usePicked = (key: string) => {
  const route = useRoute()
  const router = useRouter()

  const pickedId = computed(() => {
    const value = route.query[key]
    return typeof value === 'string' ? value : ''
  })
  // From one open row to another there is no step back between them.
  const linkTo = (id: string) => ({ query: { [key]: id }, replace: !!pickedId.value })
  const pick = (id: string) => router.push(linkTo(id))
  const close = () => router.replace({ query: {} })

  return { pickedId, linkTo, pick, close }
}
