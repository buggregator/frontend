import { EventTypes, type ServerEvent } from '@/shared/types'
import type { MqttPayload } from '../types'

const event = (n: number, patch: Partial<MqttPayload>): ServerEvent<MqttPayload> => ({
  uuid: `0193d1f0-7b0${n}-7000-8000-000000000001`, type: EventTypes.Mqtt, project: 'default', timestamp: 1798788022.5,
  payload: {
    client_id: n, name: 'shop-worker', state: 'online', bad: false, problem: null, version: '3.1.1', addresses: ['172.18.0.10'],
    since: '2027-01-01T11:20:01.000Z', sent: 95, recv: 407, refused: 0, breaks: 0, links: 1, subs: 2, last_at: '2027-01-01T11:20:22.000Z', ...patch
  }
})
const problem = (patch: Partial<NonNullable<MqttPayload['problem']>>) => ({
  kind: 'refused' as const, type: 'PUBLISH', topic: null, code: null, by: null, reason: null, at: '2027-01-01T11:20:19.000Z', ...patch
})

export const mqttEventMock = event(5, {})
export const mqttRefusedEventMock = event(1, {
  name: 'shop-backend', version: '5.0', sent: 412, recv: 95, refused: 18, subs: 1, bad: true, problem: problem({ topic: 'shop/admin/prices', code: 135 })
})
export const mqttSignInEventMock = event(4, {
  name: 'old-scale', state: 'offline', sent: 0, recv: 0, refused: 1, breaks: 1, subs: 0, bad: true, problem: problem({ type: 'CONNACK', code: 4 })
})
// As the server sends it with the broker down.
export const mqttNoBrokerEventMock = event(2, {
  name: 'shop-admin', state: 'offline', sent: 0, recv: 0, refused: 1, breaks: 1, subs: 0, bad: true, problem: problem({ type: 'CONNACK', code: 3, by: 'buggregator' })
})
export const mqttLostEventMock = event(3, {
  name: 'door-1', state: 'offline', sent: 1, recv: 0, breaks: 1, subs: 0, bad: true, problem: problem({ kind: 'broke', type: 'closed', by: 'network' })
})
