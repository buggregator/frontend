import { refDebounced } from '@vueuse/core'
import { computed, ref, type Ref } from 'vue'
import { countToRefresh, putNewest, useMqttApi, type MqttShow } from '@/entities/mqtt'
import { useNewestFirst } from './use-newest-first'

const PAGE_SIZE = 60

/** What a client and the broker say, the newest first. `refresh` brings what is newer, and the answers that came meanwhile. */
export const useMqttTalk = (clientId: Ref<number | null>, searchDelay = 300) => {
  const api = useMqttApi()
  const show = ref<MqttShow>('messages')
  const search = ref('')
  const q = refDebounced(computed(() => search.value.trim()), searchDelay)

  const readPage = (id: number, limit: number, before = '') => api.packets(id, { show: show.value, q: q.value, limit, before })
  const { rows, ...talk } = useNewestFirst({
    id: clientId,
    filters: [show, q],
    pageSize: PAGE_SIZE,
    readPage,
    readNews: async (id, list, most) => {
      const newest = await readPage(id, countToRefresh(list.data, PAGE_SIZE, most))
      return (now, limit) => putNewest(now, newest, limit)
    }
  })

  return { show, search, ...talk, packets: rows, isNarrowed: computed(() => !!q.value || show.value === 'bad') }
}
