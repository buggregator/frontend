import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { mqttBrokerDown, mqttNoBroker, mqttStatusMock } from '@/entities/mqtt/mocks'
import { handlers, json, openPage, publish, serve } from '../testing'
import MqttConnectPage from './mqtt-connect-page.vue'

vi.mock('@/shared/lib/io/centrifuge', async () => (await import('../testing')).centrifugeMock)

const open = async (answers: Parameters<typeof serve>[0] = {}) => {
  serve(answers)
  return (await openPage(MqttConnectPage, '/mqtt/connect')).page
}
beforeEach(() => {
  setActivePinia(createPinia())
  handlers.clear()
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
})
afterEach(() => {
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})

it('the broker answers: its address, the samples with the port of this server', async () => {
  const page = await open({ status: { ...mqttStatusMock, address: { port: 1999 } } })
  expect(page.get('[data-test="mqtt-broker-up"]').text()).toContain('Your broker answers: mosquitto:1883')
  expect(page.text()).toContain('MQTT_ADDR: ":1999"')
  expect(page.text()).toContain("1999, 'shop-backend'")
  await page.get('[data-test="mqtt-lang-shell"]').trigger('click')
  expect(page.text()).toMatch(/mosquitto_pub -h \S+ -p 1999/)
  expect(page.text()).toContain('3 clients connected.')
})
it('a connection alone does not prove a broker', async () => {
  const page = await open({ status: { ...mqttStatusMock, online: 0, clients: 0 } })
  expect(page.get('[data-test="mqtt-broker-up"]').text()).toContain('Something answers')
  expect(page.text()).toContain('Waiting for the first client.')
})
it('this machine has another name in a container', async () => {
  const page = await open({ status: { ...mqttStatusMock, upstream: { ...mqttStatusMock.upstream!, address: '127.0.0.1:1884' } } })
  expect(page.text()).toContain('MQTT_UPSTREAM: host.docker.internal:1884')
})
it('no broker, and one that does not answer: the cause; not «waiting for the first client»', async () => {
  const none = await open({ status: mqttNoBroker })
  expect(none.get('[data-test="mqtt-closed"]').text()).toContain('No broker is set')
  expect(none.text()).toContain('MQTT_UPSTREAM: mosquitto:1883')
  expect(none.text()).not.toContain('Waiting')
  const page = await open({ status: mqttBrokerDown })
  expect(page.get('[data-test="mqtt-broker-down"]').text()).toContain('connection refused')
  expect(page.find('[data-test="mqtt-broker-up"]').exists()).toBe(false)
  publish('mqtt.status', { upstream: mqttStatusMock.upstream, listening: true })
  await flushPromises()
  expect(page.find('[data-test="mqtt-broker-up"]').exists()).toBe(true)
})
it('the server does not answer, or is too old', async () => {
  const gone = await open({ over: () => json({ message: 'database is locked' }, 500) })
  expect(gone.get('[data-test="mqtt-no-status"]').text()).toMatch(/database is locked.*Try again/)
  const old = await open({ over: () => null })
  expect(old.get('[data-test="mqtt-unsupported"]').text()).toContain('does not show MQTT')
})
it('promises nothing that is not built', async () => {
  expect((await open()).text()).not.toMatch(/is the broker|soon|WebSocket|8883/i)
})
