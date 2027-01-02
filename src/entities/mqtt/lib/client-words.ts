import type { IconName } from '@/shared/ui'
import type { MqttClient, MqttLink, MqttStatus, MqttSub, MqttUpstream, MqttWill } from '../types'
import { codeTag, codeText } from './code-words'

type StateWord = { tone: 'ok' | 'err' | 'warn' | 'info'; icon: IconName; text: string }

export const countOf = (n: number, one: string) => `${n.toLocaleString('en-US')} ${one}${n === 1 ? '' : 's'}`

/**
 * How a client is now. `end`: how its last connection ended, where that is
 * known; the list knows only that there were breaks.
 */
export const clientState = (
  { state, breaks }: Pick<MqttClient, 'state' | 'breaks'>,
  end?: 'goodbye' | 'refused' | 'lost'
): StateWord => {
  if (state === 'online') return { tone: 'ok', icon: 'check', text: 'Connected' }
  if (state === 'loop') return { tone: 'err', icon: 'repeat', text: 'Reconnects all the time' }
  if (end === 'goodbye' || !breaks) return { tone: 'info', icon: 'plug-off', text: 'Disconnected' }
  return { tone: 'err', icon: 'plug-off', text: end === 'refused' ? 'Not let in' : end === 'lost' ? 'Link lost' : 'Not connected' }
}

/** What stands beside the state in the list. */
export const clientTraffic = ({ state, links, sent, recv }: Pick<MqttClient, 'state' | 'links' | 'sent' | 'recv'>) =>
  state === 'loop' ? countOf(links, 'attempt') : `${sent.toLocaleString('en-US')} sent, ${recv.toLocaleString('en-US')} received`

export const willText = ({ topic, text, retain }: MqttWill) => `${topic} = ${text || '(empty)'}${retain ? ', retained' : ''}`

export const linkRows = (client: MqttClient, link: MqttLink | null) => {
  const promised = link?.keep_alive_s
  return [
    { label: 'Client', value: client.name },
    { label: 'Version', value: client.version && `MQTT ${client.version}` },
    { label: 'Login', value: client.login && `${client.login}, password not kept` },
    { label: 'Address', value: `${client.addresses.join(', ')}${client.transport === 'ws' ? ', WebSocket' : ', TCP'}` },
    { label: 'Library', value: link?.library },
    { label: 'Sign of life', value: promised === 0 ? 'not promised' : promised && `every ${promised} s` },
    { label: 'Will', value: link && (link.will ? willText(link.will) : 'none') },
    { label: 'Answer of the broker', value: link?.ack_avg_ms != null && `${link.ack_avg_ms.toFixed(1)} ms on average` }
  ].filter(({ value }) => value)
}

export const subState = ({ qos, granted, code }: MqttSub): { text: string; isRefused: boolean } => {
  if (code !== null) return { text: `refused: ${codeText(code)}, ${codeTag(code)}`, isRefused: true }
  if (granted === null) return { text: `QoS ${qos}, no answer yet`, isRefused: false }
  return { text: granted < qos ? `QoS ${granted} granted, ${qos} asked for` : `QoS ${granted}, granted`, isRefused: false }
}

const UPSTREAM = {
  refused: 'connection refused',
  timeout: 'no answer in time',
  tls_failed: 'no encrypted connection',
  unknown_host: 'no such host'
}

/** Why the broker does not answer; «» when it does, or nobody knows yet. */
export const upstreamTrouble = (upstream: MqttUpstream | null | undefined) =>
  !upstream?.state || upstream.state === 'answers' ? '' : UPSTREAM[upstream.state]

/** Why apps cannot connect to Buggregator at all, and what to do. */
export const closedPort = ({ way, listening, why_not, address }: MqttStatus): { title: string; text: string } | null => {
  if (listening) return null
  const port = address.port ?? 1883
  switch (why_not) {
    case 'port_taken':
      return {
        title: `Port ${port} is taken`,
        text: 'Another program on this machine has it, perhaps the broker itself. Give Buggregator another one in MQTT_ADDR, then restart it.'
      }
    case 'not_allowed':
      return { title: `Port ${port} may not be opened`, text: 'The system does not let Buggregator open it. Choose another one in MQTT_ADDR, then restart Buggregator.' }
    case 'bad_upstream':
      return { title: 'The address of the broker cannot be used', text: 'MQTT_UPSTREAM takes mosquitto:1883 or mqtt://host:port. Correct it, then restart Buggregator.' }
    case 'upstream_is_buggregator':
      return { title: 'The address of the broker leads back to Buggregator', text: 'MQTT_UPSTREAM has to name your broker, not this port. Correct it, then restart Buggregator.' }
    case 'off':
      return { title: 'The MQTT port is switched off', text: 'Whoever runs this server set MQTT_ADDR to off.' }
    default:
      return way === 'none'
        ? { title: 'No broker is set', text: 'Tell Buggregator where your broker is, and the talk of your apps with it shows up here.' }
        : { title: 'The MQTT port is closed', text: 'The log of Buggregator says why.' }
  }
}
