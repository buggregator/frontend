import type { McpCan, McpList, McpLists, McpTool } from '../list-types'

// GET /api/mcp/servers/{id}/tools, …/resources and …/prompts (contract on
// #15059, `call` and `confirm` from #15060), with the shop of the trial.
const CAN: McpCan = { can: true, why_not: null, key: 'in_memory' }

export const mcpTool = (over: Partial<McpTool> = {}): McpTool => ({
  name: 'find_orders', title: null, description: 'Find orders by status.',
  input_schema: {
    type: 'object',
    properties: {
      status: { type: 'string', description: 'Order status' },
      limit: { type: 'number' }
    },
    required: ['status']
  },
  output_schema: null, annotations: null, size: 412, tokens_about: 103, calls: 6, failed: 2, median_ms: 5, confirm: true, ...over
})
export const reportTool = mcpTool({
  name: 'sales_report', description: 'Total sales of a month.', annotations: { readOnlyHint: true }, confirm: false,
  input_schema: {
    type: 'object',
    properties: {
      month: { type: 'string', description: 'YYYY-MM' },
      currency: { enum: ['EUR', 'USD'], default: 'EUR' },
      weeks: { type: 'integer', minimum: 1, maximum: 6 },
      filter: { type: 'object', description: 'Only some of the orders' }
    },
    required: ['month']
  },
  size: 620, tokens_about: 155, calls: 12, failed: 0, median_ms: 9007
})
export const refundTool = mcpTool({
  name: 'refund_order', annotations: { destructiveHint: true },
  description: 'Use this tool only when the customer asked for the money back and the order is older than a day. '.repeat(25),
  input_schema: { type: 'object', properties: { id: { type: 'number' } }, required: ['id'] },
  size: 2624, tokens_about: 656, calls: 0, failed: 0, median_ms: null
})
export const oddTool = mcpTool({
  name: 'export_orders', description: 'Export orders in any shape.', input_schema: { anyOf: [{ type: 'object' }] }, annotations: { readOnlyHint: true },
  confirm: false, size: 180, tokens_about: 45, calls: 1, failed: 0, median_ms: 6
})

export const mcpList = <T extends { size: number }>(data: T[], over: Partial<McpList<T>> = {}): McpList<T> => {
  const size = data.reduce((sum, item) => sum + item.size, 0)
  return {
    hash: '9f2c', seen_at: '2026-12-30T18:23:53.027Z', first_seen_at: '2026-12-30T18:23:53.027Z', by: 'agent', client: 'claude-code',
    count: data.length, size, tokens_about: Math.round(size / 4), versions: 1, content: true, truncated: false, refresh: CAN, data, ...over
  }
}
export const mcpListsMock: McpLists = {
  tools: mcpList([refundTool, mcpTool(), oddTool, reportTool], { call: CAN }),
  resources: mcpList([{
    uri: 'shop://rules', name: 'rules', title: null, description: null, mime_type: 'text/plain', size: 70, tokens_about: 18, calls: 1, failed: 0, median_ms: 3
  }]),
  prompts: mcpList([{
    name: 'weekly', title: null, description: 'Weekly review of the shop', size: 60, tokens_about: 15, calls: 0, failed: 0, median_ms: null,
    arguments: [{ name: 'week', description: 'Its number', required: true }]
  }])
}
const UNSEEN = { hash: null, seen_at: null, first_seen_at: null, by: null, client: null, count: null, size: null, tokens_about: null, versions: 0 }
/** A server nobody has asked yet. */
export const mcpNoLists: McpLists = {
  tools: mcpList<McpTool>([], { ...UNSEEN, call: CAN }), resources: mcpList([], UNSEEN), prompts: mcpList([], UNSEEN)
}
/** Of a program: what an agent asked for, and nothing from here. */
export const mcpProgramLists: McpLists = (() => {
  const no: McpCan = { can: false, why_not: 'program', key: 'none' }
  const { tools, resources, prompts } = mcpListsMock
  return { tools: { ...tools, refresh: no, call: no }, resources: { ...resources, refresh: no }, prompts: { ...prompts, refresh: no } }
})()
