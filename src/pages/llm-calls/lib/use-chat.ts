import { ref, shallowRef, watch, type Ref, type ShallowRef } from 'vue'
import {
  GenAILoadError,
  useGenAIApi,
  type GenAIChatDetail,
  type GenAITurn,
  type GenAITurnMessages
} from '@/entities/genai'
import { oneAtATime } from '@/shared/lib/one-at-a-time'

// The calls whose messages come in one answer.
export const TEXT_PAGE = 50

const messageOf = (e: unknown) => (e instanceof Error ? e.message : String(e))
const isGone = (e: unknown) => e instanceof GenAILoadError && e.status === 404

// The id of its chat may change without anything new in the call.
const versionOf = ({ chat_id: _, ...rest }: GenAITurn) => JSON.stringify(rest)

const nothing = (id: string): GenAITurnMessages => ({
  call_id: id, system: [], new_messages: [], output: [], omitted_messages: 0, truncated: false
})

// The messages of the calls of a chat, in pages, as they are needed.
const useChatTexts = (api: ReturnType<typeof useGenAIApi>, chat: ShallowRef<GenAIChatDetail | null>) => {
  // By call id.
  const messages = shallowRef<ReadonlyMap<string, GenAITurnMessages>>(new Map())
  const textError = ref('')
  // Loaded, but the call has changed since.
  const stale = new Set<string>()
  let loading = new Map<number, Promise<void>>()

  const loadPage = async (page: number) => {
    // Another one after a reset: this answer is then of the chat before.
    const mine = loading
    const { id, turns } = chat.value!
    const offset = page * TEXT_PAGE
    try {
      // One more: the results of the last tool calls come with the next call.
      const rows = await api.chatMessages(id, offset, TEXT_PAGE + 1)
      if (mine !== loading) return
      const next = new Map(messages.value)
      // The chat changed meanwhile: its pages are others now, ensure() goes on.
      const asked = chat.value?.turns === turns ? turns.slice(offset, offset + TEXT_PAGE) : []
      // A call without an answer was deleted: not asked for again.
      for (const turn of asked) {
        if (!next.has(turn.id)) next.set(turn.id, nothing(turn.id))
        stale.delete(turn.id)
      }
      for (const row of rows) next.set(row.call_id, row)
      messages.value = next
      textError.value = ''
    } catch (e) {
      if (mine === loading) textError.value = messageOf(e)
    }
  }

  // The messages of these calls, unless they are here.
  const ensure = async (ids: string[]): Promise<void> => {
    const missing = new Set(ids.filter((id) => !messages.value.has(id) || stale.has(id)))
    if (!missing.size || !chat.value) return
    const pages = new Set(
      chat.value.turns.flatMap((t, i) => (missing.has(t.id) ? [Math.floor(i / TEXT_PAGE)] : []))
    )
    if (!pages.size) return
    const mine = loading
    await Promise.all(
      [...pages].map((page) => {
        const running = mine.get(page) ?? loadPage(page).finally(() => mine.delete(page))
        mine.set(page, running)
        return running
      })
    )
    if (mine === loading && !textError.value) await ensure(ids)
  }

  const reload = (ids: string[]) => {
    ids.forEach((id) => stale.add(id))
    return ensure(ids)
  }
  const reset = () => {
    messages.value = new Map()
    textError.value = ''
    stale.clear()
    loading = new Map()
  }

  return { messages, textError, ensure, reload, reset }
}

// A chat: all its calls at once, their messages as the person reads.
export const useChat = (chatId: Ref<string>) => {
  const api = useGenAIApi()

  const state = ref<'loading' | 'ready' | 'error'>('loading')
  const error = ref('')
  // Gone from the server: nothing to try again.
  const isDeleted = ref(false)
  const chat = shallowRef<GenAIChatDetail | null>(null)
  const { messages, textError, ensure, reload, reset } = useChatTexts(api, chat)
  // The calls the last update brought.
  const newIds = ref<string[]>([])
  let seq = 0

  const fail = (e: unknown) => {
    chat.value = null
    isDeleted.value = isGone(e)
    error.value = messageOf(e)
    state.value = 'error'
  }

  const load = async () => {
    const id = ++seq
    state.value = 'loading'
    chat.value = null
    newIds.value = []
    reset()
    try {
      const next = await api.chat(chatId.value)
      if (id !== seq) return
      chat.value = next
      state.value = 'ready'
    } catch (e) {
      if (id === seq) fail(e)
    }
  }

  // After a live notice, whatever chat it names: a late call may have made
  // this one a part of another. What is on screen stays until the answer is in.
  const refresh = oneAtATime(async () => {
    if (!chat.value) return
    const id = seq
    try {
      const next = await api.chat(chat.value.id)
      if (id !== seq || !chat.value) return
      // Most notices are of other chats.
      if (JSON.stringify(next) === JSON.stringify(chat.value)) return
      const before = new Map(chat.value.turns.map((t) => [t.id, versionOf(t)]))
      const arrived = next.turns.filter((t) => !before.has(t.id)).map((t) => t.id)
      const changed = next.turns
        .filter((t) => before.has(t.id) && before.get(t.id) !== versionOf(t) && messages.value.has(t.id))
        .map((t) => t.id)
      chat.value = next
      if (arrived.length) newIds.value = arrived
      if (changed.length) await reload(changed)
    } catch (e) {
      // Else the next notice tries again.
      if (id === seq && isGone(e)) fail(e)
    }
  })

  const isSame = (id: string) =>
    chat.value?.id === id || !!chat.value?.turns.some((t) => t.id === id)
  const follow = (id: string) => {
    // None: the page is being left.
    if (id && !isSame(id)) load()
  }
  watch(chatId, follow, { immediate: true })

  return { state, error, isDeleted, chat, messages, textError, newIds, load, refresh, ensure }
}
