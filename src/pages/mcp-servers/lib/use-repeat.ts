import { computed, type Ref } from 'vue'
import {
  hasLongNumber, hiddenError, isSameArgs, keptArgs, repeatCommand, useMcpApi, useMcpLive, type McpCallDetail, type McpLists, type McpProblem
} from '@/entities/mcp'
import { useOpened } from '@/shared/lib/opened'
import { useServerKey } from './use-server-key'
import { useToolCall, type Callee } from './use-tool-call'

const longNumber = (kept: McpCallDetail, baseUrl?: string): McpProblem => {
  const command = repeatCommand(kept, baseUrl, true)
  const way = kept.repeat?.arguments === 'whole'
    ? 'From here this call can be sent only as it was, with nothing changed in it.'
    : 'So this call cannot be sent from here.'
  return {
    reason: 'long_number',
    title: 'A number in it is too long for the browser.',
    text: `It would be sent changed. ${way}${command && ` The terminal sends what you write to the letter: ${command}`}`
  }
}

const fieldsOf = (args: { name: string; description?: string | null; required?: boolean }[]) => ({
  type: 'object',
  properties: Object.fromEntries(args.map(({ name, description }) => [name, { type: 'string', description }])),
  required: args.filter(({ required }) => required).map(({ name }) => name)
})
/** What the server wants now; null: it is not known, the arguments are written as JSON. */
const schemaOf = ({ method, name }: McpCallDetail['call'], lists?: McpLists) => {
  if (method === 'resources/read') return fieldsOf([{ name: 'uri', description: 'The address of the resource', required: true }])
  const isIt = (one: { name: string }) => one.name === name
  if (method !== 'prompts/get') return lists?.tools.data.find(isIt)?.input_schema ?? null
  const args = lists?.prompts.data.find(isIt)?.arguments
  return args ? fieldsOf(args) : null
}

/** Making a kept call once more, with other arguments. Each call keeps its form while the page is open. */
export const useRepeat = (kept: Ref<McpCallDetail | null>, project: Ref<string | undefined>, baseUrl: Ref<string | undefined>) => {
  const api = useMcpApi()
  const serverId = computed(() => (kept.value?.repeat?.can ? kept.value.call.server.id : ''))
  // The schema of the form, and the address a typed key is meant for.
  const server = useOpened(serverId, async (id) => {
    const [lists, { target }] = await Promise.all([api.lists(id), api.server(id)])
    return { lists, target }
  })
  useMcpLive({ call: () => {}, changed: server.refresh, project: () => project.value, also: ['mcp.server'] })

  const callee = computed<Callee | null>(() => {
    const now = kept.value
    if (!now?.repeat?.can || server.state.value === 'loading') return null
    const { call, repeat } = now
    const start = keptArgs(now)
    const isAsItWas = (values: Record<string, unknown>) =>
      repeat.arguments === 'whole' && isSameArgs(start, values)
    return {
      key: call.id,
      tool: {
        name: call.name,
        input_schema: schemaOf(call, server.detail.value?.lists),
        annotations: repeat.destructive ? { destructiveHint: true } : null,
        confirm: repeat.destructive !== false
      },
      args: { start, check: hiddenError },
      refuse: (values) => (!isAsItWas(values) && hasLongNumber(values, call.args_start) ? longNumber(now, baseUrl.value) : null),
      // Nothing changed: the server takes them as they were sent, to the letter.
      send: (values, more) => api.repeat({ call_id: call.id, ...(!isAsItWas(values) && { arguments: values }), ...more })
    }
  })

  const toolCall = useToolCall(callee)
  const serverKey = useServerKey(serverId, computed(() => server.detail.value?.target))
  return { toolCall, serverKey }
}
export type Repeat = ReturnType<typeof useRepeat>
