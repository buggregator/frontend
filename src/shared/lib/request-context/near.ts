import type { ServerEvent } from '../../types'
import type { RelatedItem } from './types'

/** Further away in time is no clue (design #12460): seconds. */
export const NEARBY_SECONDS = 2

type Hosted = { server_name?: unknown; hostname?: unknown; payloads?: { origin?: { hostname?: unknown } }[] }

/** The machine an event names: Sentry, the profiler, Ray and Inspector do. */
export const hostOf = (event?: ServerEvent<unknown>): string | undefined => {
  const payload = event?.payload as (Hosted & { host?: { hostname?: unknown } }[]) | undefined
  const name =
    payload?.server_name || payload?.hostname || payload?.payloads?.[0]?.origin?.hostname || payload?.[0]?.host?.hostname
  return typeof name === 'string' ? name : undefined
}

// When it began and ended, from the event that was asked for.
const momentsOf = ({ offset_ms: at, duration_ms: took = 0 }: RelatedItem) => [at, at + took]

/**
 * What came with some part of the request, not only while it ran: the server
 * looks around the whole of it, and a long one has everything of its minutes.
 * One that names another machine than the request did is not of it.
 */
export const nearOnly = (
  nearby: RelatedItem[],
  items: RelatedItem[],
  eventOf: (id: string) => ServerEvent<unknown> | undefined
): RelatedItem[] => {
  const moments = items.length ? items.flatMap(momentsOf) : [0]
  const own = new Set(items.map(({ id }) => hostOf(eventOf(id))).filter(Boolean))
  return nearby.filter((item) => {
    // A request that still ran then is close, however long ago it began.
    const [from, to] = momentsOf(item)
    const isClose = moments.some((at) => at >= from - NEARBY_SECONDS * 1000 && at <= to + NEARBY_SECONDS * 1000)
    const host = isClose && own.size ? hostOf(eventOf(item.id)) : undefined
    return isClose && (!host || own.has(host))
  })
}
