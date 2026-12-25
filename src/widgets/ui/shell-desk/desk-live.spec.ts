import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, expect, it } from 'vitest'
import { computed, defineComponent, h, ref, shallowRef } from 'vue'
import { providePane, type PaneList } from '@/shared/lib/shell'
import { useEventsStore } from '@/shared/stores'
import { useConnectionStore } from '@/shared/stores/connections'
import DeskLive from './desk-live.vue'

beforeEach(() => setActivePinia(createPinia()))

it('a pause has one number: what waited over the list before it counts too', () => {
  useConnectionStore().addWSConnection()
  const store = useEventsStore()
  store.initializeEvents([])
  store.pause()
  store.addList([{ uuid: 'a', type: 'sms', payload: {}, timestamp: 1, project: 'default' }] as never)
  const list = shallowRef<PaneList>({ offers: [], isLoading: false, held: 60 })
  const page = mount(
    defineComponent(() => {
      providePane({
        name: 'list', list, width: ref(400), openId: computed(() => undefined), isBeside: computed(() => true),
        isPicked: computed(() => true), isAddressed: computed(() => true), ownsKey: () => true
      })
      return () => h(DeskLive)
    })
  )
  expect(page.text()).toBe('Paused, 61 new')
  expect(page.get('button').attributes('title')).toContain('61 new')
})
