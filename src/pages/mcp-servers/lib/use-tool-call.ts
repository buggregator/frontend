import { useIntervalFn } from '@vueuse/core'
import { computed, effectScope, getCurrentScope, reactive, shallowReactive, watch, type Ref } from 'vue'
import { createArgsEditor, isOpen, problemOf, useMcpApi, type McpCall, type McpHeaders, type McpProblem, type McpReply, type McpTool } from '@/entities/mcp'
import { useMcpCall } from './use-mcp-call'

const POLL_MS = 2000
// The second click of a double one is no second call, however fast the first was.
const PAUSE_MS = 600

const marksOf = ({ annotations, confirm }: McpTool) => JSON.stringify([annotations, confirm])

/**
 * Calls of tools by hand. Each tool keeps its own arguments and its last call
 * while the page is open, so an answer that comes late lands with its tool.
 */
export const useToolCall = (serverId: Ref<string>, tool: Ref<McpTool | undefined>) => {
  const api = useMcpApi()
  const scope = getCurrentScope() ?? effectScope()

  const create = (server: string, given: McpTool) => {
    const seen = shallowReactive({ tool: given })
    const args = scope.run(() => createArgsEditor(() => seen.tool.input_schema))!
    const work = reactive({
        server,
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
    return { seen, args, work }
  }
  type Session = ReturnType<typeof create>
  const sessions = new Map<string, Session>()
  const session = computed(() => {
    const { value } = tool
    if (!value || !serverId.value) return null
    const key = JSON.stringify([serverId.value, value.name])
    const known = sessions.get(key) ?? create(serverId.value, value)
    sessions.set(key, known)
    known.seen.tool = value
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
    const { work, seen, args } = now
    const marks = marksOf(seen.tool)
    const values = args.read()
    if (!values) return 'wrong'
    work.isUnsure = mustConfirm.value && !work.isSure
    if (work.isUnsure) return 'unsure'
    const confirm = mustConfirm.value || undefined
    work.isSending = true
    work.pausedUntil = Date.now() + PAUSE_MS
    work.problem = null
    // The next call asks again.
    work.isSure = false
    try {
      const answer = await api.callTool({ server: work.server, tool: seen.tool.name, arguments: values, confirm, headers })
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
