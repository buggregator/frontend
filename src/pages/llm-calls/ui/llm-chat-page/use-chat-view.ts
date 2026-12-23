import { computed, ref, watch, type Ref } from 'vue'
import { chatBlocks, chatTree, turnsOf, type GenAIChatDetail } from '@/entities/genai'

// What of a chat is on screen: the open branches and the failed tries shown
// one by one. `isAtEnd`: the reader follows the latest call; `viewId`: the call
// being read.
export const useChatView = (
  chat: Ref<GenAIChatDetail | null>,
  openCall: Ref<string>,
  isAtEnd: () => boolean,
  viewId: () => string
) => {
  const picked = ref<Record<string, string>>({})
  const expanded = ref<string[]>([])

  const turns = computed(() => chat.value?.turns ?? [])
  const tree = computed(() => chatTree(turns.value))
  const choice = () => ({ picked: picked.value, expanded: expanded.value, openCall: openCall.value })
  const blocks = computed(() => chatBlocks(tree.value, choice()))
  const shown = computed(() => new Set(blocks.value.flatMap(turnsOf).map((t) => t.id)))

  const pick = (fork: string, branch: string) => {
    picked.value = { ...picked.value, [fork]: branch }
  }
  const expand = (id: string) => {
    expanded.value = [...expanded.value, id]
  }
  const openBranches = (id: string) => {
    for (const { fork, branch } of tree.value.places.get(id) ?? []) pick(fork, branch)
  }
  // Opens the branches the call is in, and the failed tries around it.
  const reveal = (id: string) => {
    if (!expanded.value.includes(id)) expand(id)
    openBranches(id)
  }
  // Live: the branches on screen stay, unless the reader is at the end. Two
  // ways that stood in one line may be branches now: the call being read wins.
  watch(chat, (next, before) => {
    if (!next || !before || isAtEnd()) return
    chatBlocks(chatTree(before.turns), choice()).flatMap(turnsOf).forEach((t) => openBranches(t.id))
    openBranches(viewId())
  })
  // A new call would switch the branch being read: it stays the one picked
  // for the open call.
  watch([openCall, () => !!chat.value], () => openCall.value && reveal(openCall.value), { immediate: true })

  return { turns, tree, blocks, shown, pick, expand, reveal }
}
