import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { effectScope, nextTick, ref, shallowRef } from 'vue'
import type { SentryErrorGroup } from '@/entities/sentry/types'
import { useEventsStore } from '@/shared/stores'
import { useGroupIds } from './use-group-ids'

const group = (fingerprint: string, sample_event_id: string) => ({ fingerprint, sample_event_id }) as SentryErrorGroup

describe('the error a group leads to', () => {
  beforeEach(() => {
    sessionStorage.clear()
    setActivePinia(createPinia())
  })
  const setup = () => {
    const groups = shallowRef([group('f1', 'a1'), group('f2', 'b1')])
    const openId = ref<string | undefined>('b1')
    const idOf = effectScope().run(() => useGroupIds(groups, openId))!
    return { groups, openId, ids: () => groups.value.map(idOf) }
  }

  it('stays the open one when a newer error of the group comes; another group takes the newest', () => {
    const { groups, openId, ids } = setup()
    groups.value = [group('f2', 'b2'), group('f1', 'a2')]
    expect(ids()).toEqual(['b1', 'a2'])
    groups.value = [group('f2', 'b3'), group('f1', 'a2')]
    expect(ids()).toEqual(['b1', 'a2'])
    // Another one is opened: the group is again what the server says.
    openId.value = 'a2'
    expect(ids()).toEqual(['b3', 'a2'])
  })

  it('takes the new one when the open error was deleted', () => {
    const { groups, ids } = setup()
    useEventsStore().removeByIds(['b1' as never])
    groups.value = [group('f1', 'a1'), group('f2', 'b0')]
    expect(ids()).toEqual(['a1', 'b0'])
  })

  it('a list asked for before the delete does not bring the deleted error back', () => {
    const { groups, ids } = setup()
    useEventsStore().dropByIds(['b1' as never])
    groups.value = [group('f1', 'a1'), group('f2', 'b1')]
    groups.value = [group('f1', 'a1'), group('f2', 'b0')]
    expect(ids()).toEqual(['a1', 'b0'])
  })

  it('Back to an error that is no longer the newest: its group leads to it again', () => {
    const { groups, openId, ids } = setup()
    groups.value = [group('f1', 'a1'), group('f2', 'b2')]
    openId.value = 'a1'
    expect(ids()).toEqual(['a1', 'b2'])
    openId.value = 'b1'
    expect(ids()).toEqual(['a1', 'b1'])
  })

  it('a reload keeps the group of the open error', async () => {
    const { groups } = setup()
    await nextTick()
    groups.value = [group('f1', 'a1'), group('f2', 'b2')]
    setActivePinia(createPinia())
    const idOf = effectScope().run(() => useGroupIds(shallowRef(groups.value), ref('b1')))!
    expect(groups.value.map(idOf)).toEqual(['a1', 'b1'])
  })
})
