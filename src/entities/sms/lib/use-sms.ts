import type { ServerEvent, NormalizedEvent } from '@/shared/types';
import type { SmsMeta, SmsPayload } from "../types";
import { normalizeSmsEvent } from "./normalize-sms-event";

type TUseSms = () => {
  normalizeSmsEvent: (event: ServerEvent<SmsPayload>) => NormalizedEvent<SmsPayload, SmsMeta>
}

export const useSms: TUseSms = () => ({
  normalizeSmsEvent
})
