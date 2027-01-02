import { computed, ref, watch, type Ref } from 'vue'
import { foldersOf, topicRows, type MqttTopic } from '@/entities/mqtt'

// As many topics are seen at a glance: their folders are open from the start.
const FEW = 40

/** The rows of the tree of topics, and which folders are open. What was found by a search is open. */
export const useTopicFolders = (topics: Ref<MqttTopic[]>, q: Ref<string>, whose: Ref<unknown>) => {
  // What the person opened and closed; a search has its own.
  const turned = ref(new Map<string, boolean>())
  const turnedInSearch = ref(new Map<string, boolean>())
  // Decided once: no folder closes by itself because topics came.
  const areFew = ref<boolean | null>(null)
  watch(topics, (now) => {
    if (now.length && !q.value) areFew.value ??= now.length <= FEW
  }, { immediate: true })
  watch(q, () => (turnedInSearch.value = new Map()))
  watch(whose, () => {
    turned.value = new Map()
    areFew.value = null
  })

  const mine = computed(() => (q.value ? turnedInSearch : turned))
  const isOpen = (path: string) => mine.value.value.get(path) ?? (!!q.value || areFew.value !== false)
  const rows = computed(() => topicRows(topics.value, isOpen))
  const turn = (path: string, to = !isOpen(path)) => (mine.value.value = new Map(mine.value.value).set(path, to))
  /** The folders of a topic, so that its row is there. */
  const reveal = (name: string) => {
    const closed = foldersOf(name).filter((path) => !isOpen(path))
    if (closed.length) mine.value.value = new Map([...mine.value.value, ...closed.map((path) => [path, true] as const)])
  }
  return { rows, turn, reveal }
}
