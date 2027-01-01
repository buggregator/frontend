import { storeToRefs } from 'pinia'
import { useProfileStore } from '../../stores'

export type FieldErrors = Record<string, string>

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    // field → message of a 422
    readonly fields: FieldErrors = {},
    // An older server without the route.
    readonly unsupported = status === 404,
    // A word of the server for what went wrong, where it gives one.
    readonly reason = ''
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

/** A JSON request with the user's token; any failure is a ApiError. */
export const useApiRequest = () => {
  const { token } = storeToRefs(useProfileStore())

  return async <T>(url: string, method = 'GET', payload?: unknown): Promise<T> => {
    const headers: Record<string, string> = { 'X-Auth-Token': token.value }
    if (payload !== undefined) headers['Content-Type'] = 'application/json'
    let res: Response
    try {
      res = await fetch(url, {
        method,
        headers,
        body: payload === undefined ? undefined : JSON.stringify(payload)
      })
    } catch {
      throw new ApiError('The server cannot be reached', 0)
    }
    const body = await res.json().catch(() => null)
    if (!res.ok) {
      throw new ApiError(body?.message || body?.error || `Request failed: ${res.status}`, res.status, body?.errors || {}, undefined, body?.reason || '')
    }
    return body as T
  }
}
