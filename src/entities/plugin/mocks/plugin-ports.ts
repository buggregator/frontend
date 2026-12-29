import type { PluginFile } from '../types'
import { pluginFileMock } from './plugin-files'

const listen = { port: 5140, open: true, connections: 2, refused: 0 }

export const portPluginMock: PluginFile = { ...pluginFileMock, name: 'syslog', takes: null, listen }

export const failedPortMock: PluginFile = {
  ...portPluginMock,
  taken: 4,
  failed: 1,
  last_error: {
    message: 'syslog.lua:21: not an RFC 5424 message',
    at: '2026-12-29T18:21:00Z',
    event: '50e1fa10-14b7-4cf0-a3e8-7644ccbc2a61'
  }
}

export const closedPortMock: PluginFile = {
  ...portPluginMock,
  state: 'error',
  error: 'port 5140: the plugin "logs" has it',
  listen: { ...listen, open: false, connections: 0, reason: 'plugin', by: 'logs' }
}

/** The event of a message the plugin failed on. */
export const failedMessageMock = {
  uuid: '50e1fa10-14b7-4cf0-a3e8-7644ccbc2a61',
  type: 'plugin',
  project: 'default',
  timestamp: 1798500000,
  payload: {
    plugin: 'syslog',
    title: 'could not read a message',
    error: 'syslog.lua:21: not an RFC 5424 message',
    labels: [{ text: 'failed', color: 'red' }],
    blocks: [
      { type: 'text' as const, title: 'Error', text: 'syslog.lua:21: not an RFC 5424 message' },
      { type: 'code' as const, title: 'Bytes', code: '<b>old</b>' }
    ],
    request: {
      method: 'TCP', uri: ':5140', host: '172.17.0.1:53122', headers: {}, body: '<b>old</b>', bytes: btoa('<b>old</b>')
    }
  }
}
