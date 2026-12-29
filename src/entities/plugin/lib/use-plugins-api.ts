import { ApiError, useApiRequest } from '@/shared/lib/api-request'
import { REST_API_URL } from '@/shared/lib/io'
import type { PluginFile, PluginFileText, PluginListing, PluginTry, PluginTryInput } from '../types'

export { ApiError as PluginApiError }

const BASE = `${REST_API_URL}/api/plugins`
const one = (name: string) => `${BASE}/${encodeURIComponent(name)}`

export const usePluginsApi = () => {
  const request = useApiRequest()

  return {
    // An older server answers an unknown /api route with the page's HTML and 200.
    list: async (): Promise<PluginListing> => {
      const body = await request<PluginListing | null>(BASE)
      if (!Array.isArray(body?.plugins)) throw new ApiError('This server has no plugins', 200, {}, true)
      return body
    },
    get: (name: string, version?: string) =>
      request<PluginFileText>(version ? `${one(name)}?version=${encodeURIComponent(version)}` : one(name)),
    save: (name: string, source: string, overwrite: boolean) =>
      request<PluginFile>(BASE, 'POST', { name, source, overwrite }),
    turn: (name: string, isOn: boolean) => request<PluginFile>(`${one(name)}/${isOn ? 'on' : 'off'}`, 'POST'),
    remove: (name: string) => request<null>(one(name), 'DELETE'),
    tryOut: (name: string, source: string, input: PluginTryInput) =>
      request<PluginTry>(`${BASE}/try`, 'POST', { name, source, ...input }),
    // The saved file, as it is.
    trySaved: (name: string, event: string) => request<PluginTry>(`${BASE}/try`, 'POST', { name, event })
  }
}
