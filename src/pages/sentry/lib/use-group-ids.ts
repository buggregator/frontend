import { useSessionStorage } from '@vueuse/core'
import { shallowRef, watch, type Ref } from 'vue'
import type { SentryErrorGroup } from '@/entities/sentry/types'
import { useEventsStore } from '@/shared/stores'
import { SessionStorageKeys } from '@/shared/types'

/**
 * Which error a group of equal ones leads to: the newest, as the server says.
 * But while one of the group is open, that one: the row is the same row when
 * another error of the group comes.
 */
export const useGroupIds = (groups: Ref<SentryErrorGroup[]>, openId: Ref<string | undefined>) => {
  const held = shallowRef<{ fingerprint: string; id: string }>()
  // The group of every error a row has led to: Back opens an older one again.
  // The open one is kept over a reload.
  const groupOf = new Map<string, string>()
  // The server has them no more: a list asked for before that may still name one.
  const gone = new Set<string>()
  const kept = useSessionStorage<string[]>(SessionStorageKeys.OpenGroup, [])
  if (kept.value.length === 2) groupOf.set(kept.value[0], kept.value[1])
  watch(
    [openId, groups],
    ([id, all]) => {
      all.forEach((one) => {
        if (!gone.has(one.sample_event_id)) groupOf.set(one.sample_event_id, one.fingerprint)
      })
      const fingerprint = groupOf.get(id ?? '')
      held.value = id && fingerprint ? { fingerprint, id } : undefined
      if (id && fingerprint) kept.value = [id, fingerprint]
    },
    { immediate: true, flush: 'sync' }
  )
  // Deleted here: nothing to hold.
  useEventsStore().$onAction(({ name, args }) => {
    if (name === 'dropByIds') (args[0] as string[]).forEach((id) => gone.add(id))
    if (name !== 'removeAll' && name !== 'removeByIds') return
    if (name === 'removeAll') groupOf.clear()
    else (args[0] as string[]).forEach((id) => groupOf.delete(id))
    if (held.value && !groupOf.has(held.value.id)) held.value = undefined
  })
  return (group: SentryErrorGroup) =>
    held.value?.fingerprint === group.fingerprint ? held.value.id : group.sample_event_id
}
