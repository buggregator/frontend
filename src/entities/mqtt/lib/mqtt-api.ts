import { ApiError, useApiRequest } from '@/shared/lib/api-request'
import { REST_API_URL } from '@/shared/lib/io'
import type {
  MqttChartData, MqttClient, MqttClientDetail, MqttMessage, MqttPacket, MqttPacketDetail, MqttStatus, MqttTopicDetail, MqttTopicList
} from '../types'

// before: the cursor of the page before.
type PageQuery = { limit?: number; before?: string }
export type MqttClientsQuery = PageQuery & { project?: string; q?: string }
export type MqttShow = 'messages' | 'all' | 'bad'
export type MqttPacketsQuery = PageQuery & { show?: MqttShow; q?: string }
// after: what is newer than this message, the next to it first.
export type MqttMessagesQuery = PageQuery & { q?: string; after?: number }
export type MqttPage<T> = { data: T[]; next: string }

type PageBody<T> = { data: T[] | null; meta?: { next?: string | number | null; has_more?: boolean } }

const search = (query: object) => {
  const params = new URLSearchParams(
    Object.entries(query).flatMap(([k, v]) => (v ? [[k, String(v)]] : []))
  ).toString()
  return params && `?${params}`
}

const UNSUPPORTED = 'This server does not show MQTT'

export const useMqttApi = () => {
  const request = useApiRequest()
  const urlOf = (path: string) => `${REST_API_URL}/api/mqtt/${path}`

  const get = async <T>(path: string): Promise<T> => {
    const body = await request<T | null>(urlOf(path))
    // A server without the module may answer any path with its web page.
    if (body === null) throw new ApiError(UNSUPPORTED, 404)
    return body
  }
  const status = async (): Promise<MqttStatus> => {
    // With the module off only this path still answers, and says just that.
    const body = await get<MqttStatus | { enabled: false }>('status')
    if (!body.enabled) throw new ApiError(UNSUPPORTED, 404)
    return body
  }
  const page = async <T>(path: string, query: object): Promise<MqttPage<T>> => {
    const { data, meta } = await get<PageBody<T>>(`${path}${search(query)}`)
    return { data: data ?? [], next: meta?.has_more && meta.next ? String(meta.next) : '' }
  }

  const clients = (query: MqttClientsQuery) => page<MqttClient>('clients', query)
  const client = (id: string | number) => get<MqttClientDetail>(`clients/${encodeURIComponent(id)}`)

  return {
    status,
    clients,
    client,
    // After a clearing a connected client has another id, and the same name.
    clientByName: async (name: string, project: string) =>
      (await clients({ q: name, project, limit: 500 })).data.find((c) => c.name === name),
    packets: (clientId: number, query: MqttPacketsQuery) => page<MqttPacket>(`clients/${clientId}/packets`, query),
    packet: (id: string) => get<MqttPacketDetail>(`packets/${encodeURIComponent(id)}`),
    topics: (query: { project?: string; q?: string; limit?: number }) => get<MqttTopicList>(`topics${search(query)}`),
    topic: (id: string | number) => get<MqttTopicDetail>(`topics/${encodeURIComponent(id)}`),
    messages: (topicId: number, query: MqttMessagesQuery) => page<MqttMessage>(`topics/${topicId}/messages`, query),
    // field: one of `numbers` of the topic.
    numbers: (topicId: number, field: string, range: string) => get<MqttChartData>(`topics/${topicId}/numbers${search({ field, range })}`),
    // No project: all of them.
    clear: (project?: string) => request<unknown>(urlOf(`messages${search({ project })}`), 'DELETE')
  }
}
