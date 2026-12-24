import { pick } from "@/shared/lib/helpers";
import { normalizeEvent } from "@/shared/lib/normalize-event";
import {EventTypes, type NormalizedEvent, type ServerEvent} from "@/shared/types";
import type {RayContentColor, RayContentLabel, RayContentSize, RayDump, RayDumpMeta} from "../../types";
import { RayEventTypes } from "../../types";

export const normalizeRayEvent = (event: ServerEvent<RayDump>): NormalizedEvent<RayDump, RayDumpMeta> => {
  // The versions of PHP and the framework are on the event's page.
  let origin = {};

  (event?.payload?.payloads || [])
    .forEach(payload => {
      if (payload.origin) {
        origin = {
          ...origin,
          ...pick(payload.origin, ['file', 'line_number', 'hostname']),
        }
      }
    })

  const labels = (event?.payload?.payloads || [])
    .filter(payload => payload.type === 'label')
    .map(payload => (payload?.content as RayContentLabel)?.label)
    .filter(Boolean)

  const typeLabels = (event?.payload?.payloads || [])
    .filter(payload => Object.values(RayEventTypes).includes(payload.type as RayEventTypes))
    .map(payload => payload.type)
    .filter(Boolean)

  // The last ->color() / ->size() wins, as in Ray.
  const color = (event?.payload?.payloads || [])
    .filter(payload => payload.type === 'color')
    .map(payload => (payload.content as RayContentColor)?.color)
    .filter(Boolean)
    .pop() || 'black' as RayDumpMeta['color']

  const size = ((event?.payload?.payloads || [])
    .filter(payload => payload.type === 'size')
    .map(payload => (payload.content as RayContentSize)?.size)
    .filter(Boolean)
    .pop() || 'md') as RayDumpMeta['size']

  return normalizeEvent<RayDump, RayDumpMeta>(event, {
    type: EventTypes.RayDump,
    labels: [EventTypes.RayDump, ...labels, ...typeLabels].filter((x, i, a) => a.indexOf(x) === i),
    origin,
    meta: {
      color,
      size
    }
  })
}
