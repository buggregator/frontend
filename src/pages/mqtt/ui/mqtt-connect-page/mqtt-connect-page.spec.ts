import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { mqttBrokerDown, mqttBuiltInMock, mqttClientsMock, mqttOffMock, mqttPortTakenMock, mqttStatusMock } from '@/entities/mqtt/mocks'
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
it('Buggregator is the broker: says so, no Mosquitto in the first sample; another broker is the second way', async () => {
  const page = await open({ status: mqttBuiltInMock })
  expect(page.get('[data-test="mqtt-way"]').text()).toContain('Buggregator is an MQTT broker itself')
  expect(page.get('[data-test="mqtt-built-in"]').text()).toMatch(/is the broker, on port 1883.*asks for no login/)
  expect(page.get('pre').text()).not.toMatch(/MQTT_UPSTREAM|environment/)
  expect(page.get('[data-test="mqtt-second-way"]').text()).toContain('MQTT_UPSTREAM: mosquitto:1883')
  expect(page.text()).not.toContain('Your broker answers')
})
it.each(['php', 'node', 'python', 'shell'])('the broker asks for a login: the sample of %s has one', async (language) => {
  const page = await open({ status: { ...mqttBuiltInMock, password: true } })
  expect(page.get('[data-test="mqtt-built-in"]').text()).toContain('Apps sign in with the login of this server')
  expect(page.get('pre').text()).toContain('MQTT_PASSWORD: secret')
  await page.get(`[data-test="mqtt-lang-${language}"]`).trigger('click')
  expect(page.findAll('pre')[1].text()).toMatch(/app.*secret/s)
})
it('in front of another broker: one way only, and how to get the other', async () => {
  const page = await open()
  expect(page.get('[data-test="mqtt-way"]').text()).toContain('in front of your broker')
  expect(page.find('[data-test="mqtt-built-in"]').exists()).toBe(false)
  expect(page.find('[data-test="mqtt-second-way"]').exists()).toBe(false)
  expect(page.text()).toContain('Without MQTT_UPSTREAM Buggregator is the broker itself')
})
it('the port is taken: the samples take the next one, not that of the other program', async () => {
  const page = await open({ status: mqttPortTakenMock })
  expect(page.get('[data-test="mqtt-closed"]').text()).toMatch(/Port 1883 is taken.*MQTT_ADDR=:1884/)
  expect(page.get('pre').text()).toContain('MQTT_ADDR: ":1884"')
  expect(page.findAll('pre')[1].text()).toContain('1884')
  expect(page.find('[data-test="mqtt-built-in"]').exists()).toBe(false)
  expect(page.text()).not.toContain('Waiting')
})
it('the port is off: says so, and the sample opens it', async () => {
  const page = await open({ status: mqttOffMock })
  expect(page.get('[data-test="mqtt-closed"]').text()).toContain('The MQTT port is switched off')
  expect(page.find('[data-test="mqtt-built-in"]').exists()).toBe(false)
  expect(page.get('pre').text()).not.toContain('MQTT_')
  expect(page.text()).not.toContain('Waiting')
})
it('a wrong address of the other broker: the sample has a right one', async () => {
  const bad = await open({ status: { ...mqttOffMock, why_not: 'bad_upstream' } })
  expect(bad.get('pre').text()).toContain('MQTT_UPSTREAM: mosquitto:1883')
  const self = { ...mqttStatusMock, listening: false, why_not: 'upstream_is_buggregator' as const }
  const loop = await open({ status: { ...self, upstream: { ...self.upstream!, address: '127.0.0.1:1883' } } })
  expect(loop.get('pre').text()).toContain('MQTT_UPSTREAM: mosquitto:1883')
})
it('the other broker does not answer: the cause, and it is back by itself', async () => {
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
  for (const page of [gone, old]) expect(page.find('pre').exists()).toBe(false)
})
it('the module is switched off: only its state still answers', async () => {
  const page = await open({ over: () => ({ enabled: false }) })
  expect(page.get('[data-test="mqtt-unsupported"]').text()).toContain('the module mqtt is switched off')
  expect(page.find('pre').exists()).toBe(false)
  expect(page.find('[data-test="mqtt-closed"]').exists()).toBe(false)
})
it('the server came back with the module off: nothing of before stays', async () => {
  let isOff = false
  const page = await open({ status: mqttBuiltInMock, over: () => (isOff ? { enabled: false } : undefined) })
  expect(page.find('[data-test="mqtt-built-in"]').exists()).toBe(true)
  isOff = true
  // News of a client makes the page read at once.
  publish('mqtt.tick', { clients: [mqttClientsMock[0]], topics: [], more: false })
  await flushPromises()
  expect(page.find('[data-test="mqtt-unsupported"]').exists()).toBe(true)
  expect(page.find('[data-test="mqtt-built-in"]').exists()).toBe(false)
  expect(page.find('pre').exists()).toBe(false)
})
it('promises nothing that is not built', async () => {
  expect((await open()).text()).not.toMatch(/soon|WebSocket|8883/i)
})
