import { storeToRefs } from 'pinia'
import { ApiError } from '@/shared/lib/api-request'
import { REST_API_URL } from '@/shared/lib/io'
import { download } from '@/shared/lib/snapshot'
import { useProfileStore } from '@/shared/stores'

export type ExportFormat = 'http' | 'har'

/** Saves the captured request as a file. A link would lose the auth header. */
export const exportDump = async (uuid: string, format: ExportFormat): Promise<void> => {
  const { token } = storeToRefs(useProfileStore())
  const query = new URLSearchParams({ format, uuids: uuid })
  const res = await fetch(`${REST_API_URL}/api/http-dumps/export?${query}`, {
    headers: { 'X-Auth-Token': token.value }
  }).catch(() => {
    throw new ApiError('The server cannot be reached', 0)
  })
  if (!res.ok) {
    const body = await res.json().catch(() => null)
    throw new ApiError(body?.message || `Export failed: ${res.status}`, res.status)
  }
  await download(await res.blob(), `request-${uuid.slice(0, 8)}.${format}`)
}
