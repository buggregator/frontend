import { describe, expect, it } from 'vitest'
import {
  mqttBreak, mqttBrokerDown, mqttClient, mqttDetail, mqttDetailMock, mqttOffMock, mqttPacket, mqttPacketMock, mqttSays, mqttStatusMock
} from '../mocks'
import type { MqttStatus } from '../types'
import { breakWords, clientEnd, clientTrouble, isSignInRefused } from './break-words'
import { clientState, clientTraffic, closedPort, linkRows, portToUse, subState, upstreamTrouble } from './client-words'
import { codeHelp, codeTag, codeText } from './code-words'
import { bytesFacts, contentText, packetRows } from './packet-facts'
import { ackWord, contentLine, packetLine, senderText } from './packet-words'

const down = { dir: 'down' as const, bad: true }

describe('codes', () => {
  it('say what they mean, and are found in the docs by their number', () => {
    expect([codeText(0x87), codeTag(0x87)]).toEqual(['Not authorized', '0x87'])
    expect([codeText(4), codeTag(4)]).toEqual(['Bad user name or password', 'code 4'])
    expect(codeText(0xf0)).toBe('Unknown code')
  })
  it('«not authorized» at the sign-in is about the login, later about the rights', () => {
    expect(codeHelp(0x87, true)).toContain('password')
    expect(codeHelp(0x87)).toContain('rights')
  })
})

describe('why a connection broke', () => {
  const signIn = mqttDetailMock(4)!.breaks[0]

  it('a refused sign-in, in both versions', () => {
    expect(isSignInRefused(signIn)).toBe(true)
    expect(breakWords(signIn, 60, true)).toMatchObject({ title: 'The broker did not let the app in', tag: 'code 4' })
    expect(breakWords(signIn, 60, true).lines.join()).toContain('Compare the login and the password')
    // The same code later is no sign-in.
    expect(isSignInRefused(mqttBreak({ by: 'broker', code: 0x87 }))).toBe(false)
    const connack = mqttSays('CONNACK', { ...down, note: { code: 0x87 } })
    expect(isSignInRefused(mqttBreak({ by: 'broker', code: 0x87, before: [connack] }))).toBe(true)
  })
  it('a broker that was not reached: no code, for Buggregator answered itself', () => {
    const words = breakWords(mqttBreak({ by: 'broker', code: 3, reason: 'broker_refused' }), 60, true)
    expect(words).toMatchObject({ title: 'The broker could not be reached', tag: '' })
    expect(words.lines.join()).toContain('connection refused')
  })
  it('silence is named only when it was longer than promised', () => {
    const lines = (silent_ms: number, keepAlive: number | null, isOfLink = true) =>
      breakWords(mqttBreak({ silent_ms }), keepAlive, isOfLink).lines.join()
    expect(lines(22_000, 15)).toContain('silent for 22 s, though the app promised a sign of life every 15 s')
    // An older connection: what the app promised then is not known.
    expect(lines(22_000, 15, false)).toContain('silent for 22 s. Now the app promises a sign of life every 15 s')
    expect(lines(14_000, 15)).not.toContain('silent')
    expect(lines(900_000, 0)).not.toContain('silent')
  })
  it('a 5.0 broker that ends it with code 0 did let the app in', () => {
    const end = mqttBreak({ by: 'broker', code: 0 })
    expect(isSignInRefused(end)).toBe(false)
    expect(breakWords(end, 60, true)).toMatchObject({ title: 'The broker closed the connection', tag: '' })
  })
  it('the words of the broker and the will are told', () => {
    const { lines } = breakWords(mqttBreak({ by: 'broker', reason: 'maintenance', will_sent: true }), null, true)
    expect(lines).toEqual(['The broker says: «maintenance»', 'The broker then sent its will to those who listen.'])
  })
})

describe('the trouble of a client', () => {
  it('a later goodbye or a new connection ends it', () => {
    const { client, ...rest } = mqttDetailMock(4)!
    expect(clientTrouble({ client, ...rest })?.title).toBe('The broker did not let the app in')
    expect(clientTrouble({ client: { ...client, state: 'online' }, ...rest })).toBeNull()
    const gone = { ...client, since: '2027-01-01T11:30:00.000Z' }
    expect(clientEnd({ client: gone, breaks: rest.breaks })).toBe('goodbye')
    expect(clientTrouble({ client: gone, ...rest })).toBeNull()
  })
  it('a loop says why, and that several apps may have one name', () => {
    const words = clientTrouble(mqttDetailMock(2)!)!
    expect(words.title).toBe('It connects again and again. The broker closed the connection.')
    expect(words.lines.join()).toMatch(/Give every app a name of its own.*several addresses/)
  })
  it('a loop of clean goodbyes is not blamed on an older break', () => {
    const client = mqttClient({ state: 'loop', breaks: 1, last_at: '2027-01-01T11:20:20.000Z' })
    const why = (at: string) => clientTrouble(mqttDetail(client, { breaks: [mqttBreak({ at })] }))
    expect(why('2027-01-01T11:19:15.000Z')).toEqual({ title: 'It connects again and again', tag: '', lines: [] })
    expect(why('2027-01-01T11:19:25.000Z')?.title).toContain('The app was gone without a goodbye')
    expect(clientTrouble(mqttDetail(client))?.title).toBe('It connects again and again')
  })
})

describe('a client', () => {
  it('its state: a goodbye is no trouble', () => {
    const offline = mqttClient({ state: 'offline', breaks: 1 })
    expect(clientState(offline)).toMatchObject({ tone: 'err', text: 'Not connected' })
    expect(clientState(offline, 'lost').text).toBe('Link lost')
    expect(clientState(offline, 'refused').text).toBe('Not let in')
    expect(clientState(offline, 'goodbye')).toMatchObject({ tone: 'info', text: 'Disconnected' })
    expect(clientTraffic(mqttClient({ state: 'loop', links: 42 }))).toBe('42 attempts')
  })
  it('its facts leave out what is not known', () => {
    const { client, link } = mqttDetailMock(1)!
    const rows = Object.fromEntries(linkRows(client, link).map(({ label, value }) => [label, value]))
    expect(rows).toEqual({
      Client: 'shop-backend', Version: 'MQTT 5.0', Login: 'shop, password not kept', Address: '172.18.0.10, TCP',
      'Sign of life': 'every 60 s', Will: 'shop/status = offline, retained', 'Answer of the broker': '1.3 ms on average'
    })
    expect(linkRows(client, { ...link!, keep_alive_s: 0 })).toContainEqual({ label: 'Sign of life', value: 'not promised' })
    expect(linkRows(mqttClient({ login: null, version: null }), null).map(({ label }) => label)).toEqual(['Client', 'Address'])
  })
  it('its subscriptions: granted, less than asked for, refused, not answered', () => {
    const sub = { filter: 'a', qos: 1, granted: 1, code: null }
    expect(subState(sub).text).toBe('QoS 1, granted')
    expect(subState({ ...sub, granted: 0 }).text).toBe('QoS 0 granted, 1 asked for')
    expect(subState({ ...sub, granted: null }).text).toBe('QoS 1, no answer yet')
    expect(subState({ ...sub, granted: null, code: 0x87 })).toEqual({ text: 'refused: Not authorized, 0x87', isRefused: true })
  })
})

it('the port and the broker: says what is wrong, and nothing when nothing is', () => {
  expect(closedPort(mqttStatusMock)).toBeNull()
  expect(closedPort(mqttOffMock)?.title).toBe('The MQTT port is switched off')
  expect(closedPort({ ...mqttStatusMock, listening: false, why_not: 'port_taken' })?.title).toBe('Port 1883 is taken')
  for (const why_not of ['not_allowed', 'bad_upstream', 'upstream_is_buggregator', 'off', null] as const) {
    expect(closedPort({ ...mqttStatusMock, listening: false, why_not })?.text).toBeTruthy()
  }
  expect(upstreamTrouble(mqttStatusMock.upstream)).toBe('')
  expect(upstreamTrouble(null)).toBe('')
  expect(upstreamTrouble({ ...mqttStatusMock.upstream!, state: null })).toBe('')
  expect(upstreamTrouble(mqttBrokerDown.upstream)).toBe('connection refused')
})

it('the port to use: the open one, or another when it cannot be had', () => {
  const at = (port: number | null, why_not: MqttStatus['why_not'] = null) => portToUse({ ...mqttStatusMock, why_not, address: { port } })
  expect([at(1999), at(null, 'off'), at(1883, 'port_taken'), at(1000, 'not_allowed')]).toEqual([1999, 1883, 1884, 1883])
})

describe('packets', () => {
  it.each([
    [mqttSays('CONNECT', { note: { version: '5.0', login: null, keep_alive_s: 0 } }), 'MQTT 5.0, without a login'],
    [mqttSays('CONNACK', { dir: 'down', note: { code: 0 } }), 'let in'],
    [mqttSays('CONNACK', { ...down, note: { code: 5 } }), 'not let in: Not authorized, code 5'],
    [mqttSays('CONNACK', { ...down, note: { code: 3, by: 'buggregator' } }), 'the broker could not be reached, Buggregator answered in its place'],
    [mqttSays('SUBSCRIBE', { note: { filters: [{ filter: 'a/#', qos: 1 }, { filter: 'b', qos: 0 }] } }), 'wants to hear a/#, QoS 1; b, QoS 0'],
    [mqttSays('SUBACK', { dir: 'down', note: { codes: [1] } }), 'granted'],
    [mqttSays('SUBACK', { ...down, note: { codes: [128], code: 128 } }), 'refused: Refused, no reason given, 0x80'],
    [mqttSays('UNSUBSCRIBE', { note: { filters: [{ filter: 'b' }] } }), 'no longer wants b'],
    [mqttSays('DISCONNECT'), 'goodbye'],
    [mqttSays('DISCONNECT', { note: { code: 0 } }), 'goodbye'],
    [mqttSays('DISCONNECT', { note: { code: 4 } }), 'goodbye, but its will is to be sent'],
    [mqttSays('DISCONNECT', { ...down, note: { code: 0x8e } }), 'the broker ends it: Session taken over, 0x8E'],
    [mqttSays('closed', { bad: true, note: { by: 'network', reason: null } }), 'The app was gone without a goodbye'],
    [mqttSays('closed', { note: { by: 'buggregator' } }), 'Buggregator was stopped'],
    [mqttSays('unreadable', { bad: true, note: { error: 'not MQTT' } }), 'cannot be read: not MQTT']
  ])('%#: %o says «%s»', (packet, line) => expect(packetLine(packet)).toBe(line))

  it('the content in one line, also cut in the middle', () => {
    expect(contentLine(mqttPacket())).toBe('number: 1043, total: 83.44, items: ["watering can"]')
    expect(contentLine(mqttPacket({ start: '{"number":10' }))).toBe('{"number":10')
    expect(contentLine(mqttPacket({ kind: 'bytes', start: '', size: 12 }))).toBe('12 bytes, not a text')
    expect(contentLine(mqttPacket({ kind: 'empty', start: '', retain: true }))).toBe('empty: the kept value is forgotten')
    expect(contentLine(mqttPacket({ kind: 'word', start: 'online' }))).toBe('online')
  })
  it('the answer, by whoever gave it', () => {
    const ack = { state: 'ok', by: 'broker', ms: 1.55, code: null } as const
    expect(ackWord(mqttPacket({ ack }))).toEqual({ tone: 'ok', text: 'accepted, 1.6 ms' })
    expect(ackWord(mqttPacket({ ack: { ...ack, by: 'app' } }))?.text).toBe('app: got it, 1.6 ms')
    expect(ackWord(mqttPacket({ ack: { ...ack, state: 'refused', code: 0x97 } }))).toEqual({ tone: 'err', text: 'refused: Quota exceeded, 0x97' })
    expect(ackWord(mqttPacket({ ack: { state: 'none', by: null, ms: null, code: null } }))?.tone).toBe('dim')
    expect(ackWord(mqttPacket({ ack: { state: 'lost', by: null, ms: null, code: null } }))?.tone).toBe('err')
    expect(ackWord(mqttSays('CONNECT'))).toBeNull()
  })
  it('the sender: a guess is said to be one', () => {
    const from = { client: 'greenhouse-1', client_id: 6, by: 'link', sure: true } as const
    expect(senderText({ from })).toBe('greenhouse-1')
    expect(senderText({ from: { ...from, sure: false } })).toBe('greenhouse-1, most likely')
    expect(senderText({ from: { ...from, by: 'will' } })).toBe('the will of greenhouse-1')
    expect(senderText({ from: { client: null, client_id: null, by: 'unknown', sure: false } })).toContain('unknown')
    // It did go through Buggregator; only its record is gone.
    expect(senderText({ from: { client: null, client_id: null, by: 'link', sure: true } })).toBe('a client that is no longer kept')
    expect(senderText({ from: { client: null, client_id: null, by: 'will', sure: true } })).toBe('the will of a client that is no longer kept')
  })
  it('an open one: its parts, its content, its bytes', () => {
    const detail = mqttPacketMock(57)
    const rows = packetRows(detail.packet, detail)
    expect(rows).toContainEqual({ label: 'Handed to', value: 'shop-worker, QoS 1' })
    expect(rows).toContainEqual({ label: 'trace', value: 'ab1043' })
    expect(rows.map(({ label }) => label)).not.toContain('What it means')
    const refused = mqttPacketMock(60)
    expect(packetRows(refused.packet, refused)).toContainEqual({ label: 'What it means', value: codeHelp(0x87) })
    expect(packetRows(detail.packet, null).map(({ label }) => label)).not.toContain('Handed to')

    expect(contentText(detail.payload)).toMatchObject({ language: 'json', text: expect.stringContaining('\n  "number": 1043') })
    expect(contentText({ text: '{half', base64: null, size: 9, truncated: true })).toEqual({ text: '{half', language: 'plaintext' })
    expect(contentText(null).text).toBe('')

    const bytes = bytesFacts(mqttPacketMock(1).bytes!)
    expect(bytes.dump).toMatch(/^0000 {2}32 2f 00 11 73 68 .* {2}2\/\.\.shop\/admin\/p\n0010/)
    expect(bytes.note).toBe('The first 25 of 54 bytes. Not kept, * stands in its place: password.')
  })
  it('the detail of a client without a link', () => {
    expect(clientTrouble(mqttDetail(mqttClient(), { link: null }))).toBeNull()
  })
})
