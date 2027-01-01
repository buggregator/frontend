import { expect, it } from 'vitest'
import { mqttEventMock, mqttLostEventMock, mqttNoBrokerEventMock, mqttRefusedEventMock, mqttSignInEventMock } from '../mocks'
import type { MqttPayload } from '../types'
import { mqttEventLink, mqttSummary, mqttTraffic } from './mqtt-event'

const { problem } = mqttRefusedEventMock.payload
const trouble = (patch: Partial<NonNullable<MqttPayload['problem']>> | null) =>
  mqttSummary({ ...mqttRefusedEventMock.payload, problem: patch && { ...problem!, topic: null, code: null, ...patch } })

it('a client that is well: what it sent and got, no colour of an error', () => {
  const summary = mqttSummary(mqttEventMock.payload)
  expect(summary).toEqual({ kind: 'MQTT', title: 'shop-worker', line: '95 messages sent, 407 received, listens to 2 topics', state: 'connected' })
  expect(mqttEventLink(mqttEventMock.payload)).toEqual({ name: 'mqtt-connections', query: { client: '5' } })
})
it('one in trouble: what went wrong comes first, in words', () => {
  expect(mqttSummary(mqttRefusedEventMock.payload)).toMatchObject({ line: 'Refused at shop/admin/prices: not authorized, 0x87', state: 'refused', tone: 'err' })
  expect(mqttSummary(mqttSignInEventMock.payload)).toMatchObject({ line: 'The broker did not let it in: bad user name or password, code 4', state: 'not let in' })
  expect(mqttSummary(mqttLostEventMock.payload)).toMatchObject({ line: 'Gone without a goodbye', state: 'link lost' })
  expect(mqttSummary(mqttNoBrokerEventMock.payload)).toMatchObject({ line: 'The broker could not be reached', state: 'no broker' })
  expect(mqttTraffic(mqttRefusedEventMock.payload)).toContain('18 refused')
})
it.each([
  [{ kind: 'broke', by: 'broker', type: 'DISCONNECT', code: 0x8e }, 'The broker closed the connection: another connection came with the same name, 0x8E'],
  [{ kind: 'refused', type: 'DISCONNECT', code: 0x8b }, 'The broker closed the connection: 0x8B'],
  [{ kind: 'broke', by: 'network', type: 'closed', reason: 'broker_refused' }, 'The broker could not be reached'],
  [{ type: 'SUBACK', code: 0x80 }, 'May not listen: 0x80'],
  [{ kind: 'faulty' }, 'A packet that cannot be read, PUBLISH']
] as const)('%o', (patch, line) => expect(trouble(patch).line).toBe(line))
it('what went wrong is not kept any more: that it did is still said', () => {
  expect(trouble(null)).toMatchObject({ state: 'had trouble', tone: 'err', line: expect.stringContaining('412 messages sent') })
})
