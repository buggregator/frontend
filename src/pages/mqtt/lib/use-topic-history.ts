import type { Ref } from 'vue'
import { cutTo, useMqttApi, type MqttMessage } from '@/entities/mqtt'
import { useNewestFirst } from './use-newest-first'

const PAGE_SIZE = 30
const MOST_NEWS = 100

/** The kept messages of a topic, the newest first; `q` looks in their contents. */
export const useTopicHistory = (topicId: Ref<number | null>, q: Ref<string>) => {
  const api = useMqttApi()
  const readPage = (id: number, limit: number, before = '') => api.messages(id, { q: q.value, limit, before })

  // A message does not change and may be long: only what is newer is asked for.
  const readNews = async (id: number, { data }: { data: MqttMessage[] }) => {
    const news = data.length ? await api.messages(id, { q: q.value, limit: MOST_NEWS, after: data[0].id }) : null
    if (!news || news.next) {
      // So much came that the two parts do not meet: a hole would look like silence.
      const newest = await readPage(id, PAGE_SIZE)
      return () => newest
    }
    return (now: { data: MqttMessage[]; next: string }, most: number) => {
      const top = now.data[0]?.id ?? 0
      return cutTo({ data: [...news.data.filter((m) => m.id > top), ...now.data], next: now.next }, most)
    }
  }
  return useNewestFirst({ id: topicId, filters: [q], pageSize: PAGE_SIZE, readPage, readNews })
}
