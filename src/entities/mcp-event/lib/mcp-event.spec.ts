import { expect, it } from 'vitest'
import { mcpRunEventMock, mcpStartEventMock } from '../mocks'
import type { McpPayload } from '../types'
import { mcpEventLink, mcpSummary } from './mcp-event'

it('a failed call: the tool, what it said, how many failed, the way to the call', () => {
  expect(mcpSummary(mcpRunEventMock.payload)).toEqual({
    kind: 'MCP', title: 'pay_order: Payment failed', line: 'Claude Code to pay, 2 of 6 calls failed', state: 'tool error', tone: 'err'
  })
  expect(mcpEventLink(mcpRunEventMock.payload)).toEqual({ name: 'mcp-calls', query: { call: 'call-pay' } })
})

it('a server that did not start: its last words, the way to the server', () => {
  expect(mcpSummary(mcpStartEventMock.payload)).toMatchObject({
    title: 'stock: Error: connect ECONNREFUSED 127.0.0.1:5432', line: 'exit code 1, 2 of 2 starts failed, claude-code'
  })
  expect(mcpEventLink(mcpStartEventMock.payload)).toEqual({ name: 'mcp-server-list', query: { server: 'srv-stock' } })
})

it('contents not kept: the state in place of the text', () => {
  const bare = { ...mcpRunEventMock.payload, text: null, client: null, calls_total: 1, failed: 1 } as McpPayload
  expect(mcpSummary(bare)).toMatchObject({ title: 'pay_order: tool error', line: 'pay' })
})
