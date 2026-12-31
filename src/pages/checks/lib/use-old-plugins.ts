import { computed, ref, watch, type Ref } from 'vue'
import { usePluginsApi, type PluginFile } from '@/entities/plugin'

const NAMES_SERIES = /\bseries\s*=/

/**
 * Plugins turned on from an older server: their text names no series, so their
 * cards make no history. The server marks them (`newer`); the text it has now
 * tells whether the newer one keeps a history.
 */
export const useOldPlugins = (plugins: Ref<PluginFile[]>) => {
  const api = usePluginsApi()
  const keeping = ref<string[]>([])
  const marked = computed(() => plugins.value.filter((p) => p.newer).map((p) => p.name))

  watch(
    () => marked.value.join(),
    async (names) => {
      if (!names) return
      const examples = await api.examples().catch(() => [])
      keeping.value = examples.filter((e) => NAMES_SERIES.test(e.source)).map((e) => e.name)
    },
    { immediate: true }
  )

  return { old: computed(() => marked.value.filter((name) => keeping.value.includes(name))) }
}
