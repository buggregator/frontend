import { computed, defineAsyncComponent, toValue, type MaybeRefOrGetter } from 'vue'
import { formatDate } from '@/shared/lib/formats/date-time'
import type { NormalizedEvent } from '@/shared/types'
import type { EventSection } from '@/shared/ui'
import { formatText, mimeText, peopleText } from '../../lib/mail-text'
import { calendarTabId, isWatchPart, partTabs } from '../../lib/smtp-parts'
import { smtpRejectInfo } from '../../lib/smtp-reject'
import { SMTP_RULES_PATH } from '../../lib/smtp-rules-on'
import { STAGE_SHORT } from '../../lib/smtp-stages'
import { useMailFiles } from '../../lib/use-mail-files'
import { useSmtpAnalytics } from '../../lib/use-smtp-analytics'
import type { SMTP } from '../../types'
import { SmtpPageCode, SmtpPageHtml, SmtpPageText } from '../smtp-page-body'
import { SmtpSideChecks, SmtpSideFiles, SmtpSideLinks, SmtpSideMessage } from '../smtp-page-side'

// Only mails with other parts, an invitation or an answer of a rule need these
// (#6829, #531).
const InviteStrip = defineAsyncComponent(() => import('../invite-strip/invite-strip.vue'))
const MailCalendar = defineAsyncComponent(() => import('../mail-calendar/mail-calendar.vue'))
const MailWatch = defineAsyncComponent(() => import('../mail-watch/mail-watch.vue'))
const SmtpPartView = defineAsyncComponent(() => import('../smtp-part-view/smtp-part-view.vue'))
const SmtpPageAnswer = defineAsyncComponent(() => import('../smtp-page-answer/smtp-page-answer.vue'))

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

  // Up to 1 MB each, maybe with a frame: built when opened.
  const others = computed(() => {
    const { parts = [], calendar, to } = payload.value
    const place = 'main' as const
    const calendarId = calendar ? calendarTabId(parts) : ''
    const tabs = partTabs(parts).map((tab, i) => ({ ...tab, part: parts[i], place, lazy: true }))
    const source = tabs.find(({ id }) => id === calendarId)?.part
    return {
      calendar: !!calendar && {
        id: calendarId, label: 'Calendar', component: MailCalendar, place, lazy: true,
        props: { calendar, to, source: source?.content, isCut: source?.truncated }
      },
      watch: tabs.filter(({ part }) => isWatchPart(part.type)).map(({ part, ...tab }) => ({
        ...tab, component: MailWatch, props: { part, mail: payload.value, date: event.value.date }
      })),
      rest: tabs.filter(({ id, part }) => id !== calendarId && !isWatchPart(part.type)).map(({ part, ...tab }) => ({
        ...tab, component: SmtpPartView, props: { part }
      }))
    }
  })

  // What a receiver sees comes first, how the mail is made after it.
  const main = computed<(EventSection | false)[]>(() => {
    const { html, text, raw, attempt } = payload.value
    const { calendar, watch, rest } = others.value
    const place = 'main' as const
    const letter = !!text && { id: 'text', label: 'Text', component: SmtpPageText, props: { text }, place }
    // Without HTML the text is the letter, unless it is the invite itself.
    const isTextFirst = !html && !(calendar && /^\s*BEGIN:VCALENDAR/i.test(text))
    return [
      !!reject.value && { id: 'answer', label: 'Server answer', component: SmtpPageAnswer, props: { payload: payload.value }, place },
      !!html && { id: 'html', label: 'HTML Preview', component: SmtpPageHtml, props: { html }, place },
      isTextFirst && letter,
      calendar,
      ...watch,
      !isTextFirst && letter,
      !!html && { id: 'source', label: 'HTML Source', component: SmtpPageCode, props: { code: html, language: 'html' }, place },
      ...rest,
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
      { label: 'Rule', value: r?.ruleId ? `${r.ruleName || 'no name'}${r.ruleId.startsWith('config-') ? ', yaml' : ''}` : '', to: { path: SMTP_RULES_PATH, query: { rule: r?.ruleId } } },
      { label: 'Stage', value: r ? STAGE_SHORT[r.stage] : '' },
      { label: 'From', value: peopleText(p.from) },
      { label: 'To', value: peopleText(p.to) },
      { label: 'Cc', value: peopleText(p.cc) },
      { label: 'Bcc', value: peopleText(p.bcc) },
      { label: 'Reply to', value: peopleText(p.reply_to) },
      { label: 'Message ID', value: p.id },
      { label: 'Date', value: formatDate(event.value.date) },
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
      !!calendar && { id: 'invite', label: 'Invitation', component: InviteStrip, props: { calendar, tabId: calendarTabId(payload.value.parts) }, place: 'top' as const },
      ...main.value,
      files.value.length > 0 && { id: 'files', label: 'Files', count: files.value.length, component: SmtpSideFiles, props: { files: files.value }, place: side },
      !attempt && { id: 'checks', label: 'Checks', component: SmtpSideChecks, props: { groups: checks.value }, place: side },
      links.value.length > 0 && { id: 'links', label: 'Links', count: links.value.length, component: SmtpSideLinks, props: { links: links.value }, place: side },
      { id: 'message', label: 'Message', component: SmtpSideMessage, props: { rows: message.value }, place: side }
    ].filter((s): s is EventSection => !!s)
  })

  return { sections, files, reject }
}
