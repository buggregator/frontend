import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mqttBrokerDown, mqttClientsMock, mqttDetailMock, mqttNoBroker, mqttStatusMock } from '@/entities/mqtt/mocks'
import { useEventsStore } from '@/shared/stores'
import { asked, handlers, json, openPage, publish, serve, setWide } from '../testing'
import MqttConnectionsPage from './mqtt-connections-page.vue'

vi.mock('@/shared/lib/io/centrifuge', async () => (await import('../testing')).centrifugeMock)

const open = (path = '/mqtt') => openPage(MqttConnectionsPage, path)
const settle = async () => {
  await vi.advanceTimersByTimeAsync(3000)
  await flushPromises()
}

beforeEach(() => {
  setActivePinia(createPinia())
  handlers.clear()
  setWide(true)
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] })
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})

describe('what it says', () => {
  it('the list, and beside it the first client with its talk', async () => {
    serve()
    const { page } = await open()
    expect(page.get('.list-panes__left').text()).toContain('6 clients')
    expect(page.get('.list-panes__left').text()).toContain('3 connected now')
    expect(page.get('[aria-current="true"][data-client]').text()).toContain('18 refused')
    expect(page.get('[data-test="mqtt-refusals"]').text()).toMatch(/refused 18 messages.*may not write to\s*shop\/admin\/prices.*0x87/)
    expect(page.findAll('.packet')).toHaveLength(4)
    expect(page.get('.packet--bad').text()).toContain('refused: Not authorized, 0x87')
  })
  it('a refused sign-in: why, before everything else', async () => {
    serve()
    const { page } = await open('/mqtt?client=4')
    expect(page.get('.client-detail__head').text()).toContain('Not let in')
    expect(page.get('[data-test="mqtt-trouble"]').text()).toMatch(/The broker did not let the app in\.\s*Bad user name or password\./)
  })
  it('a broken link: who was silent, and the will', async () => {
    serve()
    const { page } = await open('/mqtt?client=3')
    expect(page.get('.client-detail__head').text()).toContain('Link lost')
    expect(page.get('.break-list').text()).toMatch(/gone without a goodbye.*silent for 22 s.*every 15 s.*sent its will/)
  })
  it('a loop: the newest breaks, the others on request', async () => {
    serve()
    const { page } = await open('/mqtt?client=2')
    expect(page.findAll('.break-list > li')).toHaveLength(4)
    expect(page.text()).toContain('36 earlier ones not kept in detail')
    await page.get('[data-test="mqtt-breaks-more"]').trigger('click')
    expect(page.findAll('.break-list > li')).toHaveLength(6)
  })
  it('a packet opens down to its bytes and closes again', async () => {
    serve()
    const { page } = await open()
    const row = page.get('[data-packet="60"]')
    await row.trigger('click')
    await flushPromises()
    expect(row.attributes('aria-expanded')).toBe('true')
    expect(page.get('.packet-open').text()).toContain('What it means')
    expect(page.get('[data-test="mqtt-bytes"]').text()).toContain('0000  32 2f 00')
    await row.trigger('click')
    expect(page.find('.packet-open').exists()).toBe(false)
  })
  it('the filters of the talk ask the server', async () => {
    serve()
    const { page } = await open()
    await page.get('[data-test="mqtt-show-bad"]').trigger('click')
    await flushPromises()
    expect(page.findAll('.packet')).toHaveLength(1)
    await page.get('.client-talk__search input').setValue('prices')
    await settle()
    expect(asked).toContain('GET clients/1/packets?show=bad&q=prices&limit=60')
  })
})

describe('when there is nothing, or nothing works', () => {
  const panel = async (answers: Parameters<typeof serve>[0]) => {
    serve(answers)
    const { page } = await open()
    return page.get('.status-panel').text()
  }
  it('nobody yet: where to connect to', async () => {
    expect(await panel({ status: { ...mqttStatusMock, clients: 0 }, clients: [] })).toMatch(/No client has connected yet.*:1883.*How to connect/)
  })
  it('no broker, a port that is taken: the cause, not «nobody yet»', async () => {
    expect(await panel({ status: mqttNoBroker, clients: [] })).toContain('No broker is set')
    expect(await panel({ status: { ...mqttNoBroker, why_not: 'port_taken', address: { port: 1883 } }, clients: [] })).toContain('Port 1883 is taken')
  })
  it('a failed load can be tried again; an older server is named', async () => {
    expect(await panel({ over: () => json({ message: 'database is locked' }, 500) })).toMatch(/database is locked.*Try again/)
    expect(await panel({ over: () => null })).toContain('This server does not show MQTT')
  })
  it('the broker is down: says so, and what was caught stays; it is back by itself', async () => {
    serve({ status: mqttBrokerDown })
    const { page } = await open()
    expect(page.get('[data-test="mqtt-broker-down"]').text()).toContain('mosquitto:1883, connection refused')
    expect(page.findAll('[data-client]')).toHaveLength(6)
    publish('mqtt.status', { upstream: mqttStatusMock.upstream, listening: true, rules_on: 0, problems: 0 })
    await flushPromises()
    expect(page.find('[data-test="mqtt-broker-down"]').exists()).toBe(false)
  })
  it('Buggregator itself is gone: what is on screen stays', async () => {
    serve()
    const { page } = await open()
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('Failed to fetch'))))
    publish('mqtt.changed', { project: 'default' })
    await settle()
    expect(page.findAll('[data-client]')).toHaveLength(6)
    expect(page.findAll('.packet')).toHaveLength(4)
  })
})

describe('live', () => {
  const tick = (patch: object, more = false) =>
    publish('mqtt.tick', { clients: [{ ...mqttClientsMock[0], last_at: '2027-01-01T11:21:00.000Z', ...patch }], topics: [], more })

  it('a tick changes the row and reads the talk of the open one', async () => {
    serve()
    const { page } = await open()
    asked.length = 0
    tick({ sent: 999 })
    await flushPromises()
    expect(page.get('[data-client="1"]').text()).toContain('999 sent')
    expect(asked).toContain('GET clients/1/packets?show=messages&limit=60')
    asked.length = 0
    tick({ id: 5, name: 'shop-worker' })
    await flushPromises()
    expect(asked.filter((a) => a.includes('packets'))).toEqual([])
  })
  it('during a pause nothing moves; after it all is read once', async () => {
    serve()
    const { page } = await open()
    const store = useEventsStore()
    store.$patch({ keptIds: [] })
    await flushPromises()
    tick({ sent: 999 })
    await settle()
    expect(page.get('[data-client="1"]').text()).toContain('412 sent')
    asked.length = 0
    store.$patch({ keptIds: null })
    await flushPromises()
    expect(asked.filter((a) => a.startsWith('GET clients?'))).toHaveLength(1)
  })
  it('the connection breaks during a pause, with no packet: after it the open client says so', async () => {
    let now = { ...mqttClientsMock[4] }
    const broken = { ...now, state: 'offline' as const, breaks: 1 }
    serve({ over: (path) => (path === 'clients/5' ? { ...mqttDetailMock(5), client: now, breaks: now.breaks ? mqttDetailMock(3)!.breaks : [] } : undefined) })
    const { page } = await open('/mqtt?client=5')
    publish('mqtt.tick', { clients: [now], topics: [], more: false })
    await settle()
    expect(page.get('.client-detail__head').text()).toContain('Connected')
    const store = useEventsStore()
    store.$patch({ keptIds: [] })
    await flushPromises()
    now = broken
    publish('mqtt.tick', { clients: [broken], topics: [], more: false })
    await settle()
    store.$patch({ keptIds: null })
    await settle()
    expect(page.get('.client-detail__head').text()).toContain('Link lost')
  })
  it('cleared: the open client goes on under its new id, also in the address', async () => {
    let isCleared = false
    const again = { ...mqttClientsMock[4], id: 50, sent: 0 }
    serve({
      over: (path) => {
        if (!isCleared) return undefined
        if (path === 'clients') return { data: [again], meta: {} }
        if (path === 'clients/5') return null
        return path === 'clients/50' ? { ...mqttDetailMock(5), client: again } : undefined
      }
    })
    const { page, router } = await open('/mqtt?client=5')
    isCleared = true
    publish('mqtt.changed', { project: 'default' })
    await settle()
    expect(router.currentRoute.value.query.client).toBe('50')
    expect(page.get('.client-detail__head').text()).toContain('shop-worker')
    expect(page.get('[aria-current="true"][data-client]').attributes('data-client')).toBe('50')
  })
})

describe('one pane at a time', () => {
  it('the focus goes to the open client, and back to its row', async () => {
    setWide(false)
    serve()
    const { page, router } = await open()
    await page.get('[data-client="3"]').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query.client).toBe('3')
    expect(document.activeElement).toBe(page.get('.list-panes__right').element)
    await page.get('[data-test="list-back"]').trigger('click')
    await flushPromises()
    expect(document.activeElement).toBe(page.get('[data-client="3"]').element)
  })
})

it('«Clear» asks first, and clears the project on screen', async () => {
  serve()
  const { page } = await open()
  const confirm = vi.fn(() => false)
  vi.stubGlobal('confirm', confirm)
  await page.get('[data-test="mqtt-clear"]').trigger('click')
  expect(asked.some((a) => a.startsWith('DELETE'))).toBe(false)
  confirm.mockReturnValue(true)
  await page.get('[data-test="mqtt-clear"]').trigger('click')
  await flushPromises()
  expect(asked).toContain('DELETE messages')
})
