import { normalizeEvent } from "@/shared/lib/normalize-event";
import { type ServerEvent, type NormalizedEvent, EventTypes } from "@/shared/types";
import type { Profiler } from "../../types";
import { profileTraits } from "../profile-traits";

const sourceLabel = (payload: Profiler): NormalizedEvent<Profiler>['labels'] => {
  const { source } = profileTraits(payload)
  return source ? [EventTypes.Profiler, { text: source, color: 'violet' }] : [EventTypes.Profiler]
}

export const normalizeProfilerEvent = (event: ServerEvent<Profiler>): NormalizedEvent<Profiler> =>
  normalizeEvent(event, {
    type: EventTypes.Profiler,
    // #421: where the profile came from (Sentry, SPX, phpspy…), when known.
    labels: sourceLabel(event.payload),
    origin: { name: event.payload.app_name, ...event.payload.tags },
    serverName: event.payload.hostname,
  })
