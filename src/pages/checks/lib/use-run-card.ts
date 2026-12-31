import { ref, watch, type Ref } from 'vue'
import type { PluginPayload } from '@/entities/plugin'
import { useApiRequest } from '@/shared/lib/api-request'
import { REST_API_URL } from '@/shared/lib/io/constants'
import type { ServerEvent } from '@/shared/types'
import type { Run } from '../types'

/** The card of a run, for what failed in it. null: cleared, or not here yet. */
export const useRunCard = (run: Ref<Run | undefined>) => {
  const request = useApiRequest()
  const card = ref<PluginPayload | null>(null)

  watch(
    () => (run.value?.stored ? run.value.event : ''),
    async (event) => {
      card.value = null
      if (!event) return
      // The page says the rest without it, and links to the card.
      const body = await request<ServerEvent<PluginPayload> | null>(`${REST_API_URL}/api/event/${event}`).catch(() => null)
      if (run.value?.event === event) card.value = body?.payload ?? null
    },
    { immediate: true }
  )

  return { card }
}
