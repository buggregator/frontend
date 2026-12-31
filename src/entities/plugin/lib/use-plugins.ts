import { useDocumentVisibility, useIntervalFn } from '@vueuse/core'
import { computed, ref } from 'vue'
import type { PluginFile, PluginListing } from '../types'
import { PluginApiError, usePluginsApi } from './use-plugins-api'

export type PluginsState = 'loading' | 'ready' | 'error' | 'unsupported'

/**
 * The plugins of the server. A file may change without this page, by an agent
 * or in the folder, so the list is asked again every `every` ms while the page
 * is on screen and `isActive`.
 */
export const usePlugins = ({ every = 5000, isActive = () => true }: { every?: number; isActive?: () => boolean } = {}) => {
  const api = usePluginsApi()
  const listing = ref<PluginListing | null>(null)
  const state = ref<PluginsState>('loading')
  const plugins = computed(() => listing.value?.plugins ?? [])

  // Only the newest answer counts: one asked before a switch would turn it back.
  let asked = 0
  const refresh = async () => {
    const mine = ++asked
    try {
      const next = await api.list()
      if (mine !== asked) return
      listing.value = next
      state.value = 'ready'
    } catch (e) {
      if (mine !== asked) return
      if (e instanceof PluginApiError && e.unsupported) state.value = 'unsupported'
      // A list on screen stays through one lost answer.
      else state.value = listing.value ? 'ready' : 'error'
    }
  }
  const load = () => {
    state.value = 'loading'
    return refresh()
  }

  const isVisible = useDocumentVisibility()
  // One at a time: a slow answer would be dropped by the next question for ever.
  let isPolling = false
  useIntervalFn(async () => {
    if (isPolling || !isActive() || isVisible.value !== 'visible' || state.value !== 'ready') return
    isPolling = true
    await refresh()
    isPolling = false
  }, every)

  const put = (plugin: PluginFile) => {
    if (!listing.value) return
    const others = plugins.value.filter((p) => p.name !== plugin.name)
    listing.value = { ...listing.value, plugins: [...others, plugin].sort((a, b) => (a.name < b.name ? -1 : 1)) }
  }

  const turn = async (name: string, isOn: boolean) => {
    const plugin = await api.turn(name, isOn)
    asked++
    put(plugin)
  }
  // One of the ready plugins of the server.
  const addReady = async (name: string) => {
    const plugin = await api.addExample(name)
    asked++
    put(plugin)
    return plugin
  }
  // The newer text this server has of a ready plugin.
  const renew = async (name: string) => {
    const plugin = await api.renewExample(name)
    asked++
    put(plugin)
  }
  const remove = async (name: string) => {
    await api.remove(name)
    asked++
    if (listing.value) listing.value = { ...listing.value, plugins: plugins.value.filter((p) => p.name !== name) }
  }

  return { listing, plugins, state, load, refresh, turn, addReady, renew, remove }
}
