import { computed } from 'vue'
import { useRoute, useRouter, type LocationQueryRaw } from 'vue-router'
import { RouteName } from '@/shared/types'

export const CALL_TABS = ['request', 'conversation', 'tools', 'run'] as const
export type CallTab = (typeof CALL_TABS)[number]

const one = (value: unknown) => (typeof value === 'string' ? value : '')

// An open chat in the URL: its id, the open call and its tab. The filters of
// the list stay in the query for the way back.
export const useChatQuery = () => {
  const route = useRoute()
  const router = useRouter()

  const chatId = computed(() => one(route.params.chatId))
  const callId = computed(() => one(route.query.call))
  const tab = computed<CallTab>(() => CALL_TABS.find((t) => t === route.query.tab) ?? 'request')
  const filterQuery = computed<LocationQueryRaw>(() => {
    const { call: _c, tab: _t, ...rest } = route.query
    return rest
  })

  const chatRoute = (chat: string, call = '', nextTab: CallTab = 'request') => ({
    name: RouteName.LlmChat,
    params: { chatId: chat },
    query: {
      ...filterQuery.value,
      ...(call ? { call } : {}),
      ...(nextTab !== 'request' ? { tab: nextTab } : {})
    }
  })
  // Opening is a step Back undoes; going through calls and closing are not.
  const openCall = (id: string) => {
    const to = chatRoute(chatId.value, id, id ? tab.value : 'request')
    return id && !callId.value ? router.push(to) : router.replace(to)
  }
  const setTab = (next: CallTab) => router.replace(chatRoute(chatId.value, callId.value, next))
  // The same chat under the id it has now.
  const renameChat = (id: string) => router.replace(chatRoute(id, callId.value, tab.value))

  const listRoute = computed(() => ({ name: RouteName.LlmCalls, query: filterQuery.value }))
  // Back when the list is the page before, so that its history does not grow.
  const toList = () => {
    const isBefore = window.history.state?.back === router.resolve(listRoute.value).fullPath
    return isBefore ? router.back() : router.push(listRoute.value)
  }

  return { chatId, callId, tab, filterQuery, chatRoute, openCall, setTab, renameChat, listRoute, toList }
}
