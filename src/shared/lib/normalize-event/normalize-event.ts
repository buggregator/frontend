import type { NormalizedEvent, ServerEvent } from "../../types";

type Fields<M> = Pick<NormalizedEvent<unknown, M>, 'type' | 'labels'>
  & Partial<Pick<NormalizedEvent<unknown, M>, 'origin' | 'serverName' | 'meta'>>

// The part every event type's normalizer shares: id, date from the timestamp
// and the type's own labels. The card says the type and the time itself, so a
// label that repeats the type is left out.
export const normalizeEvent = <T, M = unknown>(
  event: ServerEvent<T>,
  { type, labels, origin = null, serverName = "", meta }: Fields<M>,
): NormalizedEvent<T, M> => {
  const date = event.timestamp ? new Date(event.timestamp * 1000) : null

  return {
    id: event.uuid,
    type,
    labels: labels.filter((label) => label !== type),
    origin,
    serverName,
    date,
    payload: event.payload,
    ...(meta === undefined ? {} : { meta }),
  }
}
