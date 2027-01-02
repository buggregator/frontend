import { ref, shallowRef, watch, type Ref } from 'vue'
import { problemOf, useMcpApi, type McpHeaders, type McpListKind, type McpProblem, type McpRefreshed } from '@/entities/mcp'
import { countOf } from '@/shared/lib/formats/count-text'
import { useOpened } from '@/shared/lib/opened'

const WORDS: Record<McpListKind, string> = { tools: 'tool', resources: 'resource', prompts: 'prompt' }
const KINDS = Object.keys(WORDS) as McpListKind[]

const saidOf = ({ lists }: McpRefreshed) => {
  const failed = KINDS.filter((kind) => lists[kind].error).map(
    (kind) => `The list of ${kind} did not come: ${lists[kind].error?.text || 'an error without words'}.`
  )
  const changed = KINDS.filter((kind) => lists[kind].changed).map(
    (kind) => `${countOf(lists[kind].count ?? 0, WORDS[kind])} now, not the same as before.`
  )
  const isSame = !failed.length && !changed.length && KINDS.some((kind) => lists[kind].changed === false)
  return { isBad: !!failed.length, text: [...failed, ...changed, isSame && 'The server answered: nothing has changed.'].filter(Boolean).join(' ') }
}

/** The lists of a server as they are kept, and asking the server for them anew. */
export const useMcpLists = (serverId: Ref<string>) => {
  const api = useMcpApi()
  const opened = useOpened(serverId, api.lists)

  const isAsking = ref(false)
  const problem = shallowRef<McpProblem | null>(null)
  const said = ref({ isBad: false, text: '' })
  let turn = 0
  watch(serverId, () => {
    turn += 1
    isAsking.value = false
    problem.value = null
    said.value = { isBad: false, text: '' }
  })

  // An answer about a server that is no longer open says nothing here.
  const ask = async (headers?: McpHeaders) => {
    if (isAsking.value || !serverId.value) return
    const mine = ++turn
    isAsking.value = true
    problem.value = null
    said.value = { isBad: false, text: '' }
    try {
      const answer = await api.refresh(serverId.value, headers)
      if (mine !== turn) return
      await opened.refresh()
      if (mine === turn) said.value = saidOf(answer)
    } catch (e) {
      if (mine === turn) problem.value = problemOf(e)
    } finally {
      if (mine === turn) isAsking.value = false
    }
  }

  return { ...opened, isAsking, problem, said, ask }
}
