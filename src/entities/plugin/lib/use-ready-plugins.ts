import { computed, ref, watch, type Ref } from 'vue'
import type { PluginFile, ReadyPlugin } from '../types'
import { usePluginsApi } from './use-plugins-api'

/**
 * The plugins that come with the server and are not in the folder yet. Asked for
 * once, when `isReady`; an older server has none.
 */
export const useReadyPlugins = (plugins: Ref<PluginFile[]>, isReady: () => boolean) => {
  const api = usePluginsApi()
  const all = ref<ReadyPlugin[]>([])
  const ready = computed(() => all.value.filter(({ name }) => !plugins.value.some((p) => p.name === name)))

  const stop = watch(
    isReady,
    async (now) => {
      if (!now) return
      // The page works without this list, and has a link to the files instead.
      all.value = await api.examples().catch(() => [])
      stop()
    },
    { flush: 'post' }
  )

  return { ready }
}
