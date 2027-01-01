import { flushPromises, mount } from '@vue/test-utils'
import { vi } from 'vitest'
import type { Component } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { mqttClientsMock, mqttDetailMock, mqttPacketMock, mqttStatusMock, mqttTalkMock } from '@/entities/mqtt/mocks'
import type { MqttClient, MqttStatus } from '@/entities/mqtt/types'
import { serveAt } from '@/shared/lib/testing'
import { RouteName } from '@/shared/types'

export { asked, centrifugeMock, handlers, json, publish, setWide } from '@/shared/lib/testing'

type Answers = { status?: MqttStatus; clients?: MqttClient[]; over?: (path: string, url: URL, init?: RequestInit) => unknown }

/** What /api/mqtt answers; `over` goes first, undefined is «as usual». */
export const mqttAnswer = ({ status = mqttStatusMock, clients = mqttClientsMock, over }: Answers) =>
  (path: string, url: URL, init?: RequestInit): unknown => {
    const own = over?.(path, url, init)
    if (own !== undefined) return own
    const [what, id, part] = path.split('/')
    if (what === 'status') return status
    if (what === 'messages') return { status: true }
    if (what === 'packets') return mqttPacketMock(Number(id))
    if (part === 'packets') {
      const show = url.searchParams.get('show')
      const data = mqttTalkMock.filter((p) => (show === 'bad' ? p.bad : show === 'messages' ? p.type === 'PUBLISH' : true))
      return { data: Number(id) === 1 ? data : [], meta: { next: null, has_more: false } }
    }
    if (id) return mqttDetailMock(Number(id))
    return { data: clients, meta: { next: null, has_more: false } }
  }
export const serve = (answers: Answers = {}) => serveAt('/api/mqtt/', mqttAnswer(answers))

const Other = { template: '<i/>' }
export const openPage = async (page: Component, path: string) => {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/mqtt', name: RouteName.MqttConnections, component: Other },
      { path: '/mqtt/connect', name: RouteName.MqttConnect, component: Other }
    ]
  })
  await router.push(path)
  const wrapper = mount(page, { attachTo: document.body, global: { plugins: [router] } })
  await vi.dynamicImportSettled()
  await flushPromises()
  return { page: wrapper, router }
}
