import {
  mqttClientsMock, mqttDetailMock, mqttMessagesMock, mqttNumbersMock, mqttPacketMock, mqttStatusMock, mqttTalkMock, mqttTopicMock, mqttTopicsMock
} from '@/entities/mqtt/mocks'
import type { MqttClient, MqttStatus, MqttTopic } from '@/entities/mqtt/types'

// What the server says, for the specs and the stories.
export type Answers = { status?: MqttStatus; clients?: MqttClient[]; topics?: MqttTopic[]; over?: (path: string, url: URL, init?: RequestInit) => unknown }

const messagesAnswer = (id: number, query: URLSearchParams) => {
  const limit = Number(query.get('limit'))
  const [before, after] = [query.get('before'), query.get('after')]
  const all = mqttMessagesMock(id, 40).filter((m) =>
    (!before || m.id < Number(before)) && (!after || m.id > Number(after)) && (m.text ?? '').includes(query.get('q') ?? ''))
  const data = all.slice(0, limit)
  return { data, meta: { next: data.at(-1)?.id ?? null, has_more: all.length > limit } }
}

/** What /api/mqtt answers; `over` goes first, undefined is «as usual». */
export const mqttAnswer = ({ status = mqttStatusMock, clients = mqttClientsMock, topics = mqttTopicsMock, over }: Answers) =>
  (path: string, url: URL, init?: RequestInit): unknown => {
    const own = over?.(path, url, init)
    if (own !== undefined) return own
    const [what, id, part] = path.split('/')
    if (what === 'status') return status
    if (what === 'messages') return { status: true }
    if (what === 'packets') return mqttPacketMock(Number(id))
    if (what === 'topics') {
      if (part === 'messages') return messagesAnswer(Number(id), url.searchParams)
      if (part === 'numbers') return mqttNumbersMock(Number(id))
      if (id) return mqttTopicMock(Number(id))
      const q = url.searchParams.get('q') ?? ''
      const data = topics.filter(({ name, last }) => `${name} ${last.start}`.includes(q))
      return { data, meta: { total: data.length, more: false } }
    }
    if (part === 'packets') {
      const show = url.searchParams.get('show')
      const data = mqttTalkMock.filter((p) => (show === 'bad' ? p.bad : show === 'messages' ? p.type === 'PUBLISH' : true))
      return { data: Number(id) === 1 ? data : [], meta: { next: null, has_more: false } }
    }
    if (id) return mqttDetailMock(Number(id))
    return { data: clients, meta: { next: null, has_more: false } }
  }
