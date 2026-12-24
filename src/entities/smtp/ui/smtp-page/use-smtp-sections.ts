import moment from 'moment'
import { computed, defineAsyncComponent, toValue, type MaybeRefOrGetter } from 'vue'
import type { NormalizedEvent } from '@/shared/types'
import type { EventSection } from '@/shared/ui'
import { formatText, mimeText } from '../../lib/mail-text'
import { partTabs } from '../../lib/smtp-parts'
import { smtpRejectInfo } from '../../lib/smtp-reject'
import { STAGE_SHORT } from '../../lib/smtp-rule'
import { SMTP_RULES_PATH } from '../../lib/smtp-rule-from-mail'
import { useMailFiles } from '../../lib/use-mail-files'
import { useSmtpAnalytics } from '../../lib/use-smtp-analytics'
import type { SMTP, SMTPUser } from '../../types'
import { SmtpPageCode, SmtpPageHtml, SmtpPageText } from '../smtp-page-body'
import { SmtpSideChecks, SmtpSideFiles, SmtpSideLinks, SmtpSideMessage } from '../smtp-page-side'

// Only mails with other parts, an invitation or an answer of a rule need these
// (#6829, #531).
const SmtpInviteCard = defineAsyncComponent(() => import('../smtp-invite-card/smtp-invite-card.vue'))
const SmtpPartView = defineAsyncComponent(() => import('../smtp-part-view/smtp-part-view.vue'))
const SmtpPageAnswer = defineAsyncComponent(() => import('../smtp-page-answer/smtp-page-answer.vue'))

const emails = (list?: SMTPUser[]) => (list ?? []).map((u) => u.email).join(', ')

// The parts of a mail, for any page that shows one.
export const useSmtpSections = (source: MaybeRefOrGetter<NormalizedEvent<SMTP>>) => {
  const event = computed(() => toValue(source))
  const payload = computed(() => event.value.payload)
  const reject = computed(() => smtpRejectInfo(payload.value))

  const { files } = useMailFiles(() => event.value.id)
  const { metrics, mimeTree, links, deliverability, contentQa, compatibility, security } =
    useSmtpAnalytics(
      computed(() => payload.value.raw || ''),
      computed(() => payload.value.html || ''),
      computed(() => payload.value.text || ''),
      computed(() => payload.value.subject || '')
    )

  const main = computed<(EventSection | false)[]>(() => {
    const { html, text, raw, parts = [], attempt } = payload.value
    const tabs = partTabs(parts)
    const place = 'main' as const
    return [
      !!reject.value && { id: 'answer', label: 'Server answer', component: SmtpPageAnswer, props: { payload: payload.value }, place },
      !!html && { id: 'html', label: 'HTML Preview', component: SmtpPageHtml, props: { html }, place },
      !!text && { id: 'text', label: 'Text', component: SmtpPageText, props: { text }, place },
      !!html && { id: 'source', label: 'HTML Source', component: SmtpPageCode, props: { code: html, language: 'html' }, place },
      // Up to 1 MB each, maybe with a frame: built when opened.
      ...parts.map((part, i) => ({ ...tabs[i], component: SmtpPartView, props: { part }, place, lazy: true })),
      !(attempt && !raw) && { id: 'raw', label: 'Raw', component: SmtpPageCode, props: { code: raw, language: 'plaintext' }, place }
    ]
  })

  const checks = computed(() => [
    { title: 'Deliverability', findings: deliverability.value },
    { title: 'Content', findings: contentQa.value },
    { title: 'Compatibility', findings: compatibility.value },
    { title: 'Security', findings: security.value }
  ])

  const message = computed(() => {
    const p = payload.value
    const r = reject.value
    return [
      { label: 'Rule', value: r?.ruleId ? r.ruleName || 'no name' : '', to: { path: SMTP_RULES_PATH, query: { rule: r?.ruleId } } },
      { label: 'Stage', value: r ? STAGE_SHORT[r.stage] : '' },
      { label: 'From', value: emails(p.from) },
      { label: 'To', value: emails(p.to) },
      { label: 'Cc', value: emails(p.cc) },
      { label: 'Bcc', value: emails(p.bcc) },
      { label: 'Reply to', value: emails(p.reply_to) },
      { label: 'Message ID', value: p.id },
      { label: 'Date', value: moment(event.value.date).format('DD.MM.YYYY HH:mm:ss') },
      { label: 'Method', value: p.calendar?.method },
      { label: 'Format', value: formatText(p) },
      { label: 'Charset', value: metrics.value.charset === 'unknown' ? '' : metrics.value.charset },
      { label: 'Links', value: p.html ? links.value.length : '' },
      { label: 'Images', value: p.html ? metrics.value.imageCount : '' },
      { label: 'Parts', value: mimeTree.value ? mimeText(mimeTree.value) : '', code: true }
    ]
  })

  const sections = computed<EventSection[]>(() => {
    const side = 'side' as const
    const { calendar, attempt } = payload.value
    return [
      !!calendar && { id: 'invite', label: 'Invitation', component: SmtpInviteCard, props: { calendar }, place: 'top' as const },
      ...main.value,
      files.value.length > 0 && { id: 'files', label: 'Files', count: files.value.length, component: SmtpSideFiles, props: { files: files.value }, place: side },
      !attempt && { id: 'checks', label: 'Checks', component: SmtpSideChecks, props: { groups: checks.value }, place: side },
      links.value.length > 0 && { id: 'links', label: 'Links', count: links.value.length, component: SmtpSideLinks, props: { links: links.value }, place: side },
      { id: 'message', label: 'Message', component: SmtpSideMessage, props: { rows: message.value }, place: side }
    ].filter((s): s is EventSection => !!s)
  })

  return { sections, files, reject }
}
