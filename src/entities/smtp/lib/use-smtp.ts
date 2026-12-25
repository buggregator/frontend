import type { ServerEvent, NormalizedEvent } from '@/shared/types';
import type { SMTP, SmtpMeta } from "../types";
import { normalizeSmtpEvent } from "./normalize-smtp-event";

type TUseSmtp = () => {
  normalizeSmtpEvent: (event: ServerEvent<SMTP>) => NormalizedEvent<SMTP, SmtpMeta>
}

export const useSmtp: TUseSmtp = () => ({
  normalizeSmtpEvent
})
