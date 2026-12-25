import { shallowRef, watch, type Ref } from 'vue'
import type { SentryErrorGroup } from '@/entities/sentry/types'
import { useEventsStore } from '@/shared/stores'

/**
 * Which error a group of equal ones leads to: the newest, as the server says.
 * But while one of the group is open, that one: the row is the same row when
 * another error of the group comes.
 */
export const useGroupIds = (groups: Ref<SentryErrorGroup[]>, openId: Ref<string | undefined>) => {
  const held = shallowRef<{ fingerprint: string; id: string }>()
  watch(
    [openId, groups],
    ([id, all]) => {
      if (id && held.value?.id === id) return
      const group = id ? all.find((one) => one.sample_event_id === id) : undefined
      held.value = group && { fingerprint: group.fingerprint, id: group.sample_event_id }
    },
    { immediate: true, flush: 'sync' }
  )
  // Deleted, here or elsewhere: nothing to hold.
  useEventsStore().$onAction(({ name, args }) => {
    if (name === 'removeAll' || (name === 'removeByIds' && (args[0] as string[]).includes(held.value?.id ?? '')))
      held.value = undefined
  })
  return (group: SentryErrorGroup) =>
    held.value?.fingerprint === group.fingerprint ? held.value.id : group.sample_event_id
}
