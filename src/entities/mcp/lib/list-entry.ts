import { countOf } from '@/shared/lib/formats/count-text'
import type { KeyValue } from '@/shared/ui'
import type { McpListKind, McpLists, McpPrompt, McpResource, McpTool } from '../list-types'
import { durationText } from './call-words'
import { marksText, toolMark } from './tool-words'

/** A tool, a resource or a prompt, as the list and its page show it. */
export type ListEntry = {
  // As the protocol calls it.
  id: string
  title: string
  description: string
  mark: ReturnType<typeof toolMark>
  size: number
  tokens: number
  calls: number
  failed: number
  rows: KeyValue[]
  schemas: { title: string; schema: unknown }[]
  // Only the name is kept.
  isBare: boolean
}

const required = (schema: unknown) => {
  const names = (schema as { required?: unknown } | null)?.required
  return Array.isArray(names) ? names.join(', ') : ''
}
type Any = McpTool | McpResource | McpPrompt
const common = (item: Any, hasContent: boolean) => ({
  title: item.title ?? '',
  description: item.description ?? '',
  mark: null,
  size: item.size,
  tokens: item.tokens_about,
  calls: item.calls,
  failed: item.failed,
  schemas: [] as ListEntry['schemas'],
  isBare: !hasContent
})
const usage = (item: Any): KeyValue[] => [
  { label: 'Calls of agents', value: item.calls ? [countOf(item.calls, 'call'), item.failed && `${item.failed} failed`].filter(Boolean).join(', ') : 'none yet' },
  { label: 'Usually takes', value: durationText(item.median_ms) },
  { label: 'Costs the model', value: `about ${countOf(item.tokens_about, 'token')}` }
]

const ofTool = (tool: McpTool, hasContent: boolean): ListEntry => ({
  ...common(tool, hasContent),
  id: tool.name,
  mark: toolMark(tool),
  rows: [
    { label: 'Must be there', value: tool.input_schema ? required(tool.input_schema) || 'nothing' : null },
    { label: 'Marks', value: hasContent ? marksText(tool) : null },
    ...usage(tool)
  ],
  schemas: [{ title: 'Schema of the arguments', schema: tool.input_schema }, { title: 'Schema of the answer', schema: tool.output_schema }]
    .filter(({ schema }) => schema != null)
})
const ofResource = (resource: McpResource, hasContent: boolean): ListEntry => ({
  ...common(resource, hasContent),
  id: resource.uri,
  title: resource.title ?? resource.name ?? '',
  rows: [{ label: 'Name', value: resource.name }, { label: 'Type', value: resource.mime_type }, ...usage(resource)]
})
const ofPrompt = (prompt: McpPrompt, hasContent: boolean): ListEntry => ({
  ...common(prompt, hasContent),
  id: prompt.name,
  rows: [
    ...(prompt.arguments ?? []).map(({ name, description, required: isRequired }) => ({
      label: name, value: [description, isRequired ? 'must be there' : 'optional'].filter(Boolean).join(', ')
    })),
    ...usage(prompt)
  ]
})

/** The entries of a list: what agents call most first, then what costs most. */
export const listEntries = (lists: McpLists, kind: McpListKind): ListEntry[] => {
  // After a cut the last entries have no contents.
  const isKept = (item: Any) => lists[kind].content && (!lists[kind].truncated || item.description !== null || ('input_schema' in item && item.input_schema != null))
  const entries = {
    tools: () => lists.tools.data.map((t) => ofTool(t, isKept(t))),
    resources: () => lists.resources.data.map((r) => ofResource(r, isKept(r))),
    prompts: () => lists.prompts.data.map((p) => ofPrompt(p, isKept(p)))
  }[kind]()
  return entries.sort((a, b) => b.calls - a.calls || b.size - a.size)
}
export const findEntries = (entries: ListEntry[], search: string) => {
  const words = search.toLowerCase().split(/\s+/).filter(Boolean)
  return entries.filter(({ id, title, description }) => {
    const text = `${id} ${title} ${description}`.toLowerCase()
    return words.every((word) => text.includes(word))
  })
}
