import { ApiError, useApiRequest } from '@/shared/lib/api-request'
import { REST_API_URL } from '@/shared/lib/io'
import type { MqttClient, MqttClientDetail, MqttPacket, MqttPacketDetail, MqttStatus } from '../types'

// before: the cursor of the page before.
type PageQuery = { limit?: number; before?: string }
export type MqttClientsQuery = PageQuery & { project?: string; q?: string }
export type MqttShow = 'messages' | 'all' | 'bad'
export type MqttPacketsQuery = PageQuery & { show?: MqttShow; q?: string }
export type MqttPage<T> = { data: T[]; next: string }

type PageBody<T> = { data: T[] | null; meta?: { next?: string | number | null; has_more?: boolean } }

const search = (query: object) => {
  const params = new URLSearchParams(
    Object.entries(query).flatMap(([k, v]) => (v ? [[k, String(v)]] : []))
  ).toString()
  return params && `?${params}`
}

export const useMqttApi = () => {
  const request = useApiRequest()
  const urlOf = (path: string) => `${REST_API_URL}/api/mqtt/${path}`

  const get = async <T>(path: string): Promise<T> => {
    const body = await request<T | null>(urlOf(path))
    // A server without the module may answer any path with its web page.
    if (body === null) throw new ApiError('This server does not show MQTT', 404)
    return body
  }
  const page = async <T>(path: string, query: object): Promise<MqttPage<T>> => {
    const { data, meta } = await get<PageBody<T>>(`${path}${search(query)}`)
    return { data: data ?? [], next: meta?.has_more && meta.next ? String(meta.next) : '' }
  }

  const clients = (query: MqttClientsQuery) => page<MqttClient>('clients', query)
  const client = (id: string | number) => get<MqttClientDetail>(`clients/${encodeURIComponent(id)}`)

  return {
    status: () => get<MqttStatus>('status'),
    clients,
    client,
    // After a clearing a connected client has another id, and the same name.
    clientByName: async (name: string, project: string) =>
      (await clients({ q: name, project, limit: 500 })).data.find((c) => c.name === name),
    packets: (clientId: number, query: MqttPacketsQuery) => page<MqttPacket>(`clients/${clientId}/packets`, query),
    packet: (id: string) => get<MqttPacketDetail>(`packets/${encodeURIComponent(id)}`),
    // No project: all of them.
    clear: (project?: string) => request<unknown>(urlOf(`messages${search({ project })}`), 'DELETE')
  }
}
