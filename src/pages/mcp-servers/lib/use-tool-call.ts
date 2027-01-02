import { useIntervalFn } from '@vueuse/core'
import { computed, effectScope, getCurrentScope, reactive, shallowReactive, watch, type Ref } from 'vue'
import { createArgsEditor, isOpen, problemOf, useMcpApi, type McpCall, type McpHeaders, type McpProblem, type McpReply, type McpSent, type McpTool } from '@/entities/mcp'
import { useMcpCall } from './use-mcp-call'

const POLL_MS = 2000
// The second click of a double one is no second call, however fast the first was.
const PAUSE_MS = 600

type Args = Record<string, unknown>
type Given = Pick<McpTool, 'name' | 'input_schema' | 'annotations' | 'confirm'>
/** What can be called from a page. */
export type Callee = {
  // Its arguments and its last call are kept under it.
  key: string
  tool: Given
  // What its arguments are at first, and what else may be wrong with them.
  args?: Parameters<typeof createArgsEditor>[1]
  // Not sent with these, and why.
  refuse?: (values: Args) => McpProblem | null
  send: (values: Args, more: { confirm?: true; headers?: McpHeaders }) => Promise<McpSent>
}

/** A tool of the list of a server. */
export const useListedTool = (serverId: Ref<string>, tool: Ref<McpTool | undefined>) => {
  const api = useMcpApi()
  return computed<Callee | null>(() => {
    const [server, given] = [serverId.value, tool.value]
    if (!server || !given) return null
    return {
      key: JSON.stringify([server, given.name]),
      tool: given,
      send: (values, more) => api.callTool({ server, tool: given.name, arguments: values, ...more })
    }
  })
}

const marksOf = ({ annotations, confirm }: Given) => JSON.stringify([annotations, confirm])

/**
 * Calls by hand. Each tool keeps its own arguments and its last call
 * while the page is open, so an answer that comes late lands with its tool.
 */
export const useToolCall = (callee: Ref<Callee | null>) => {
  const api = useMcpApi()
  const scope = getCurrentScope() ?? effectScope()

  const create = (given: Callee) => {
    const seen = shallowReactive({ tool: given.tool })
    const args = scope.run(() => createArgsEditor(() => seen.tool.input_schema, given.args))!
    const work = reactive({
        // The person's yes, for one call.
        isSure: false,
        // The server wants a yes though the list does not say so.
        isAsked: false,
        isUnsure: false,
        isSending: false,
        isActing: false,
        problem: null as McpProblem | null,
        callId: '',
        // As last told, also when its page cannot be read.
        last: null as McpCall | null,
        pausedUntil: 0
      })
    // The yes was for the tool as it was.
    scope.run(() => watch(() => marksOf(seen.tool), () => (work.isSure = false), { flush: 'sync' }))
    return { callee: given, seen, args, work }
  }
  type Session = ReturnType<typeof create>
  const sessions = new Map<string, Session>()
  const session = computed(() => {
    const { value } = callee
    if (!value) return null
    const known = sessions.get(value.key) ?? create(value)
    sessions.set(value.key, known)
    known.seen.tool = value.tool
    return known
  })

  const sent = useMcpCall(computed(() => session.value?.work.callId ?? ''))
  const call = computed(() => sent.detail.value?.call ?? session.value?.work.last ?? null)
  const isBusy = computed(() => {
    const work = session.value?.work
    if (!work) return false
    return work.isSending || sent.state.value === 'loading' || (!!call.value && isOpen(call.value) && !sent.isDeleted.value)
  })
  const mustConfirm = computed(() => !!session.value && (session.value.seen.tool.confirm !== false || session.value.work.isAsked))

  // One press, one call: nothing here sends it a second time.
  const send = async (headers?: McpHeaders) => {
    const now = session.value
    if (!now || isBusy.value || Date.now() < now.work.pausedUntil) return 'busy'
    const { work, seen, args, callee: { send: call, refuse } } = now
    const marks = marksOf(seen.tool)
    const values = args.read()
    if (!values) return 'wrong'
    const refusal = refuse?.(values)
    if (refusal) {
      work.problem = refusal
      return 'refused'
    }
    work.isUnsure = mustConfirm.value && !work.isSure
    if (work.isUnsure) return 'unsure'
    const confirm = mustConfirm.value || undefined
    work.isSending = true
    work.pausedUntil = Date.now() + PAUSE_MS
    work.problem = null
    // The next call asks again.
    work.isSure = false
    try {
      const answer = await call(values, { confirm, headers })
      work.last = answer.call
      work.callId = answer.call.id
    } catch (e) {
      const { reason } = (work.problem = problemOf(e, true))
      // Refused: nothing was called, the next press may come at once.
      if (reason !== 'unsure') work.pausedUntil = 0
      if (reason === 'confirm_required') work.isAsked = true
      // Refused before the tool was called: the yes still stands.
      else work.isSure = !!confirm && reason !== 'unsure' && marks === marksOf(seen.tool)
    } finally {
      work.isSending = false
    }
    return 'sent'
  }

  const setSure = (isSure: boolean) => {
    if (session.value) session.value.work.isSure = isSure
  }

  /** A notice of a call: of any tool called from here. */
  const put = (told: McpCall) => {
    for (const { work } of sessions.values()) if (work.callId === told.id) work.last = told
    sent.put(told)
  }

  const act = async (ask: (id: string) => ReturnType<typeof api.stopCall>) => {
    const work = session.value?.work
    if (!work?.callId || work.isActing) return
    work.isActing = true
    work.problem = null
    try {
      put((await ask(work.callId)).call)
    } catch (e) {
      work.problem = problemOf(e)
      sent.refresh()
    } finally {
      work.isActing = false
    }
  }
  const stop = () => act(api.stopCall)
  const reply = (replies: Record<string, McpReply>) => act((id) => api.reply(id, replies))

  // The live channel may be down, or the page paused: the person still waits for this one.
  useIntervalFn(() => {
    const isUnread = !!call.value && !sent.detail.value && sent.state.value === 'error' && !sent.isDeleted.value
    if ((call.value?.state === 'running' || isUnread) && !document.hidden) sent.refresh()
  }, POLL_MS)

  return { session, sent, call, isBusy, mustConfirm, setSure, send, put, stop, reply }
}
export type ToolCall = ReturnType<typeof useToolCall>
