import { flushPromises, mount } from '@vue/test-utils'
import { vi } from 'vitest'
import type { Component } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { serveAt } from '@/shared/lib/testing'
import { RouteName } from '@/shared/types'
import { mqttAnswer, type Answers } from './answers'

export { asked, centrifugeMock, handlers, json, publish, setWide } from '@/shared/lib/testing'

export const serve = (answers: Answers = {}) => serveAt('/api/mqtt/', mqttAnswer(answers))

const Other = { template: '<i/>' }
export const openPage = async (page: Component, path: string) => {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/mqtt', name: RouteName.MqttConnections, component: Other },
      { path: '/mqtt/topics', name: RouteName.MqttTopics, component: Other },
      { path: '/mqtt/connect', name: RouteName.MqttConnect, component: Other }
    ]
  })
  await router.push(path)
  const wrapper = mount(page, { attachTo: document.body, global: { plugins: [router] } })
  await vi.dynamicImportSettled()
  await flushPromises()
  return { page: wrapper, router }
}
