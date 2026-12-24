import { normalizeEvent } from "@/shared/lib/normalize-event";
import { type ServerEvent, type NormalizedEvent, EventTypes } from "@/shared/types";
import type { Profiler } from "../../types";
import { profileTitle } from "../profile-facts";
import { profileTraits } from "../profile-traits";

type Labels = NormalizedEvent<Profiler>['labels']

export const normalizeProfilerEvent = (event: ServerEvent<Profiler>): NormalizedEvent<Profiler> => {
  const { payload } = event
  const { source } = profileTraits(payload)
  const { url: _, version, ...tags } = payload.tags ?? {}
  const labels: (Labels[number] | false)[] = [
    // #421: where the profile came from (Sentry, SPX, phpspy…), when known.
    !!source && { text: source, color: 'violet' },
    !!payload.app_name && payload.app_name !== profileTitle(payload) && payload.app_name,
    !!version && String(version)
  ]
  return normalizeEvent(event, {
    type: EventTypes.Profiler,
    labels: labels.filter((label) => label !== false),
    origin: tags,
    serverName: payload.hostname,
  })
}
