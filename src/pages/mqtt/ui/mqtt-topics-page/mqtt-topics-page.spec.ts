import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mqttMessage, mqttOffMock, mqttTopic, mqttTopicMock, mqttTopicsMock } from '@/entities/mqtt/mocks'
import { useEventsStore } from '@/shared/stores'
import { asked, handlers, json, openPage, publish, serve, setWide } from '../testing'
import MqttTopicsPage from './mqtt-topics-page.vue'

vi.mock('@/shared/lib/io/centrifuge', async () => (await import('../testing')).centrifugeMock)

const open = (path = '/mqtt/topics?topic=1') => openPage(MqttTopicsPage, path)
const settle = async () => {
  await vi.advanceTimersByTimeAsync(3000)
  await flushPromises()
}
const names = (page: VueWrapper) => page.findAll('.topic-row').map((row) => row.get('.topic-row__name').element.lastChild?.textContent)
const tick = (topics = [mqttTopic({ count: 243, last: { id: 501, start: '{"temperature":30.1,"humidity":61}' } })]) =>
  publish('mqtt.tick', { clients: [], topics, more: false })
const withNews = (path: string, url: URL) =>
  path === 'topics/1/messages' && url.searchParams.get('after') === '500'
    ? { data: [mqttMessage({ id: 501, text: '{"temperature":30.1,"humidity":61}' })], meta: { next: null, has_more: false } }
    : undefined

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn()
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

describe('the tree', () => {
  it('folders with what is in them, topics with their last value', async () => {
    serve()
    const { page } = await open()
    expect(names(page)).toEqual([
      'devices', 'door-1', 'state', 'greenhouse', '1', 'climate', 'photo', 'pump', 'state',
      'shop', 'admin', 'prices', 'orders', 'confirmed', 'created', 'status'
    ])
    expect(page.get('[data-path="shop/orders"]').text()).toContain('2 topics, 190')
    expect(page.get('[data-topic="1"]').text()).toContain('temperature: 22.4, humidity: 61')
    expect(page.get('[aria-current="true"][data-topic]').attributes('data-path')).toBe('greenhouse/1/climate')
  })
  it('a folder closes and opens, by a press and by the arrows; from a topic the left one goes to its folder', async () => {
    serve()
    const { page } = await open()
    const folder = () => page.get('[data-path="shop"]')
    await folder().trigger('click')
    expect(folder().attributes('aria-expanded')).toBe('false')
    expect(page.find('[data-path="shop/status"]').exists()).toBe(false)
    await folder().trigger('keydown', { key: 'ArrowRight' })
    await page.get('[data-path="shop/status"]').trigger('keydown', { key: 'ArrowLeft' })
    await flushPromises()
    expect(document.activeElement?.getAttribute('data-path')).toBe('shop')
  })
  it('many topics: the folders are closed but for those of the open one', async () => {
    const many = Array.from({ length: 60 }, (_, i) => mqttTopic({ id: 100 + i, name: `plant/${i}/t` }))
    serve({ topics: [...mqttTopicsMock, ...many] })
    const { page } = await open()
    expect(names(page)).toEqual(['devices', 'greenhouse', '1', 'climate', 'photo', 'pump', 'plant', 'shop'])
  })
  it('finds by the name and by the last value, and opens what it found', async () => {
    serve()
    const { page } = await open()
    await page.get('.mqtt-topics__tools input').setValue('BASIL')
    await settle()
    expect(asked).toContain('GET topics?q=BASIL&limit=10000')
    expect(names(page)).toEqual(['shop', 'admin', 'prices'])
    expect(page.get('.mqtt-topics__count').text()).toBe('1 topic found')
    await page.get('.mqtt-topics__tools input').setValue('nothing like it')
    await settle()
    expect(page.get('.mqtt-topics__count').text()).toBe('No topic matches.')
  })
})

describe('the open topic', () => {
  it('what has changed since the message before, and since any other', async () => {
    serve()
    const { page } = await open()
    expect(page.findAll('.diff-lines__line--was').map((l) => l.get('code').text())).toEqual(['"temperature": 22.5,'])
    expect(page.findAll('.diff-lines__line--now').map((l) => l.get('code').text())).toEqual(['"temperature": 22.0,'])
    expect(page.get('[data-test="mqtt-compared"]').text()).toBe('Compared with the previous message: +1 −1')
    await page.get('[data-message="495"]').trigger('click')
    expect(page.get('.diff-lines__line--was code').text()).toBe('"temperature": 22.6,')
    await page.get('[data-test="mqtt-previous"]').trigger('click')
    expect(page.get('[aria-pressed="true"][data-message]').attributes('data-message')).toBe('499')
  })
  const compared = async (count: number, ...data: unknown[]) => {
    serve({ over: (path) => {
      if (path === 'topics/1/messages') return { data, meta: { next: null, has_more: false } }
      const detail = mqttTopicMock(1)!
      return path === 'topics/1' ? { ...detail, topic: { ...detail.topic, count } } : undefined
    } })
    const { page } = await open()
    return page.get('[data-test="mqtt-compared"]').text()
  }
  it('the only message that is kept is the first one only when no other came', async () => {
    expect(await compared(1, mqttMessage({ id: 500 }))).toBe('The first message, nothing to compare with')
    expect(await compared(242, mqttMessage({ id: 500 }))).toBe('No older message is kept, nothing to compare with')
  })
  it('of messages kept in part only the kept part is compared', async () => {
    const cut = (id: number, text = '{"a":[1,2,3') => mqttMessage({ id, text, size: id * 1000, truncated: true })
    expect(await compared(9, cut(500), cut(499))).toBe('The kept beginning is the same as in the previous message')
    expect(await compared(9, cut(500), cut(499, '{"a":[1,2,4'))).toContain('only the kept beginning: +1 −1')
  })
  it('the chart stays with its field when the server lists them in another order', async () => {
    let numbers = ['temperature', 'humidity']
    serve({ over: (path) => (path === 'topics/1' ? { ...mqttTopicMock(1)!, numbers } : undefined) })
    const { page } = await open()
    numbers = ['humidity', 'temperature']
    tick()
    await settle()
    expect(page.get('.time-chart').attributes('aria-label')).toMatch(/^temperature/)
  })
  it('the whole value, its bytes', async () => {
    serve()
    const { page } = await open()
    await page.get('[data-test="mqtt-view-value"]').trigger('click')
    expect(page.find('.diff-lines__line--was').exists()).toBe(false)
    await page.get('[data-test="mqtt-view-bytes"]').trigger('click')
    expect(page.get('[data-test="mqtt-value-bytes"]').text()).toContain('0000  7b 22 74')
  })
  it('one press on a number draws it', async () => {
    serve()
    const { page } = await open()
    expect(asked).toContain('GET topics/1/numbers?field=humidity&range=5m')
    await page.get('[aria-label="Chart temperature"]').trigger('click')
    await flushPromises()
    expect(asked).toContain('GET topics/1/numbers?field=temperature&range=5m')
    expect(page.get('.time-chart').attributes('aria-label')).toMatch(/^temperature, the last 5 minutes/)
    expect(page.get('[aria-label="Chart temperature"]').attributes('aria-pressed')).toBe('true')
  })
  it('the history goes back, and is searched on the server; the value stays the last one', async () => {
    serve()
    const { page } = await open()
    expect(page.findAll('[data-message]')).toHaveLength(30)
    await page.get('[data-test="mqtt-older"]').trigger('click')
    await flushPromises()
    expect(page.findAll('[data-message]')).toHaveLength(40)
    await page.get('.topic-history input').setValue('22.8')
    await settle()
    expect(asked).toContain('GET topics/1/messages?q=22.8&limit=30')
    expect(page.get('[data-test="mqtt-compared"]').text()).toContain('the previous message')
  })
  it('who sends, with the way to them; a will and a stranger are named so', async () => {
    serve()
    const { page } = await open('/mqtt/topics?topic=7')
    expect(page.findAll('.topic-open__senders li').map((li) => li.text())).toEqual([
      expect.stringContaining('door-1'), expect.stringContaining('the will of door-1'), expect.stringContaining('unknown')
    ])
    expect(page.get('.topic-open__sender').attributes('href')).toBe('/mqtt?client=3')
  })
})

describe('live', () => {
  it('a new message: in the tree, as the value, on top of the history; only it is asked for', async () => {
    serve({ over: withNews })
    const { page } = await open()
    asked.length = 0
    tick()
    await settle()
    expect(page.get('[data-topic="1"]').text()).toContain('30.1')
    expect(page.get('.diff-lines__line--now code').text()).toBe('"temperature": 30.1,')
    expect(page.findAll('[data-message]')[0].attributes('data-message')).toBe('501')
    expect(asked).toContain('GET topics/1/messages?limit=100&after=500')
    expect(asked.filter((a) => a.startsWith('GET topics?'))).toEqual([])
  })
  it('what is compared with stays while messages come', async () => {
    serve({ over: withNews })
    const { page } = await open()
    await page.get('[data-message="495"]').trigger('click')
    tick()
    await settle()
    expect(page.get('.diff-lines__line--was code').text()).toBe('"temperature": 22.6,')
    expect(page.get('.diff-lines__line--now code').text()).toBe('"temperature": 30.1,')
  })
  it('paused, the screen stands; after that it has caught up', async () => {
    let isLater = false
    const late = mqttTopic({ count: 243, last: { id: 501, start: '{"temperature":30.1}' } })
    serve({ over: (path, url) => (isLater && path === 'topics' ? { data: [late], meta: { total: 1, more: false } } : withNews(path, url)) })
    const { page } = await open()
    await page.get('[data-test="mqtt-pause"]').trigger('click')
    isLater = true
    tick()
    await settle()
    expect(page.get('[data-topic="1"]').text()).toContain('22.4')
    expect(page.findAll('[data-message]')[0].attributes('data-message')).toBe('500')
    useEventsStore().resume()
    await settle()
    expect(page.get('[data-topic="1"]').text()).toContain('30.1')
    expect(page.findAll('[data-message]')[0].attributes('data-message')).toBe('501')
  })
  it('a topic of another project stays out', async () => {
    serve()
    const { page } = await open()
    useEventsStore().setActiveProjectKey('shop')
    await settle()
    handlers.forEach((name, h) => name === 'publication' && h({
      channel: 'events.project.default', data: { event: 'mqtt.tick', data: { clients: [], topics: [mqttTopic({ id: 77, name: 'other' })], more: false } }
    }))
    await settle()
    expect(names(page)).not.toContain('other')
  })
  it('cleared: the open topic is found again by its name', async () => {
    let isCleared = false
    const again = mqttTopic({ id: 900, count: 1 })
    serve({
      over: (path) => {
        if (!isCleared) return undefined
        if (path === 'topics') return { data: [again], meta: { total: 1, more: false } }
        if (path === 'topics/900') return { ...mqttTopicMock(1)!, topic: again }
        return path.startsWith('topics/1') ? null : undefined
      }
    })
    const { router } = await open()
    isCleared = true
    publish('mqtt.changed', { project: 'default' })
    await settle()
    expect(router.currentRoute.value.query.topic).toBe('900')
  })
})

describe('when there is nothing, or nothing works', () => {
  const panel = async (answers: Parameters<typeof serve>[0]) => {
    serve(answers)
    const { page } = await open('/mqtt/topics')
    return page.get('.status-panel').text()
  }
  it('says which of them it is', async () => {
    expect(await panel({ topics: [] })).toMatch(/No topic in this project.*How to connect/)
    expect(await panel({ status: mqttOffMock, topics: [] })).toContain('The MQTT port is switched off')
    expect(await panel({ over: () => json({ message: 'database is locked' }, 500) })).toMatch(/Could not load the MQTT topics.*Try again/)
    expect(await panel({ over: () => null })).toContain('This server does not show MQTT')
  })
  it('a topic that is gone', async () => {
    serve()
    const { page } = await open('/mqtt/topics?topic=12345')
    expect(page.get('.status-panel').text()).toContain('No such topic')
  })
  it('on a phone the list, then the topic, and the way back', async () => {
    setWide(false)
    serve()
    const { page, router } = await open('/mqtt/topics')
    expect(page.get('.rules-page__panes').attributes('data-show')).toBe('rules')
    await page.get('[data-topic="1"]').trigger('click')
    await flushPromises()
    expect(page.get('.rules-page__panes').attributes('data-show')).toBe('right')
    await page.get('[data-test="list-back"]').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({})
    expect(document.activeElement?.getAttribute('data-topic')).toBe('1')
  })
})
