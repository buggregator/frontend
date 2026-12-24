import { normalizeEvent } from "@/shared/lib/normalize-event";
import { EventTypes } from "@/shared/types";
import type { ServerEvent, NormalizedEvent } from "@/shared/types";
import type { SmsMeta, SmsPayload } from "../types";
import { smsLabels } from './sms-labels'

export const normalizeSmsEvent = (event: ServerEvent<SmsPayload>): NormalizedEvent<SmsPayload, SmsMeta> => ({
  ...normalizeEvent(event, { type: EventTypes.Sms, labels: smsLabels(event.payload) }),
  meta: { project: event.project }
})
