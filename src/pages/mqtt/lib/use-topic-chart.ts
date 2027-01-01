import { useThrottleFn } from '@vueuse/core'
import { computed, onScopeDispose, ref, watch, type Ref } from 'vue'
import { numberChart, useMqttApi } from '@/entities/mqtt'
import { useOpened } from '@/shared/lib/opened'
import { useEventsStore } from '@/shared/stores'

const SPAN_S = 300
// The time goes on also while nothing comes.
const EVERY_MS = 10_000

/** The chart of one number of a topic over the last five minutes: of the field picked, or the first there was. */
export const useTopicChart = (topicId: Ref<number | null>, numbers: Ref<string[]>) => {
  const api = useMqttApi()
  const store = useEventsStore()
  const picked = ref<string | null>(null)
  watch(topicId, () => (picked.value = null))
  // The server lists the fields of the newest message first: the chart stays with
  // the one it began with.
  const first = ref<string | null>(null)
  watch([topicId, numbers], ([id, names], [before]) => {
    if (id !== before || first.value === null || !names.includes(first.value)) first.value = names[0] ?? null
  }, { immediate: true, flush: 'sync' })
  const field = computed(() => (picked.value !== null && numbers.value.includes(picked.value) ? picked.value : first.value))

  const key = computed(() => (topicId.value === null || field.value === null ? '' : `${topicId.value}:${field.value}`))
  const ask = (of: string) => {
    const at = of.indexOf(':')
    return api.numbers(Number(of.slice(0, at)), of.slice(at + 1), '5m')
  }
  const { detail, state, error, load, refresh } = useOpened(key, ask)
  const refreshSoon = useThrottleFn(() => refresh(), 1000, true, true)

  const timer = setInterval(() => {
    if (!store.isPaused && document.visibilityState === 'visible') refreshSoon()
  }, EVERY_MS)
  onScopeDispose(() => clearInterval(timer))

  const chart = computed(() => detail.value && numberChart(detail.value, SPAN_S, field.value || 'value'))
  return { field, pick: (name: string) => (picked.value = name), chart, state, error, load, refresh: refreshSoon }
}
