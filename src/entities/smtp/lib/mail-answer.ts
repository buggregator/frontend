import type { SMTP } from '../types'
import { type SmtpRejectInfo, smtpRejectInfo, smtpTalk } from './smtp-reject'
import { stageInfo } from './smtp-stages'

// What an SMTP rule did to a mail, in words for its page (#531).
export const answerTitle = (info: SmtpRejectInfo): string => {
  const at = stageInfo(info.stage).label
  if (info.kind === 'dropped') return `The connection was closed at ${at}.`
  if (info.kind === 'partial') return `Refused for ${info.refused.size} of the recipients, at ${at}.`
  return `Refused: ${info.reply.split(' ')[0]}, at ${at}.`
}

export const answerText = (info: SmtpRejectInfo): string => {
  if (info.kind === 'dropped') return 'Your app got no reply.'
  if (info.kind === 'partial') return 'The server took the mail for the others.'
  if (info.attempt)
    return 'Your app got this error. The mail itself never came, so there is no subject and no text.'
  return 'The mail came in full, then the server answered with this error. Your app did not get «250 OK».'
}

export const answerTalk = (payload: SMTP) => {
  const info = smtpRejectInfo(payload)
  const main = payload.rejected ?? payload.rejected_recipients?.[0]
  if (!info || !main) return []
  return smtpTalk({
    stage: info.stage,
    action: main.action,
    reply: info.reply,
    from: payload.from?.[0]?.email,
    to: info.stage === 'rcpt' ? payload.rejected_recipients?.[0]?.email : payload.to?.[0]?.email,
    short: true
  })
}
