import { computed, ref, watch, type Ref } from 'vue'
import { usePluginsApi, type PluginFile } from '@/entities/plugin'

const NAMES_SERIES = /\bseries\s*=/

/**
 * Plugins turned on from an older server: their text names no series, so their
 * cards make no history. The server marks any older text (`newer`), also one
 * that keeps a history: both texts tell.
 */
export const useOldPlugins = (plugins: Ref<PluginFile[]>) => {
  const api = usePluginsApi()
  const old = ref<string[]>([])
  const marked = computed(() => plugins.value.filter((p) => p.newer).map((p) => p.name))

  watch(
    () => marked.value.join(),
    async (names) => {
      old.value = []
      if (!names) return
      const [examples, stored] = await Promise.all([
        api.examples().catch(() => []),
        Promise.all(marked.value.map((name) => api.get(name).catch(() => null)))
      ])
      if (names !== marked.value.join()) return
      const keepsNow = (name: string) => examples.some((e) => e.name === name && NAMES_SERIES.test(e.source))
      old.value = stored.filter((p) => !!p && !NAMES_SERIES.test(p.source) && keepsNow(p.name)).map((p) => p!.name)
    },
    { immediate: true }
  )

  return { old }
}
