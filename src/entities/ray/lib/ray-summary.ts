import { filePlace } from '@/shared/lib/formats/file-place'
import { formatDuration } from '@/shared/lib/formats/format-duration'
import { dumpText, markupText } from '@/shared/lib/formats/plain-text'
import type { EventSummary } from '@/shared/types'
import type {
  RayContentCarbon, RayContentCustom, RayContentEloquent, RayContentEvent, RayContentException,
  RayContentFrame, RayContentFrames, RayContentJob, RayContentLabel, RayContentLock, RayContentLog, RayContentMail,
  RayContentMeasure, RayContentNotify, RayContentSQL, RayContentView, RayDump, RayPayload
} from '../types'
import { rayTitle } from './ray-title'

type Said = { text?: string; mono?: boolean; note?: string; tone?: 'err' }

const ms = (value: number) => formatDuration(value, { unit: 'ms', style: 'compact' })
const frameOf = (content: unknown) => (content as RayContentFrame)?.frame

// A dump, or plain JSON that names the class.
const jobName = (job: unknown) => dumpText((job as { class?: string } | null)?.class ?? job)

// What a kind says in one line. A kind that is not here says only its name.
const SAYS: Record<string, (content: never) => Said> = {
  log: (c: RayContentLog) => ({ text: c.values?.map((v) => (v === null ? 'null' : v === '' ? 'empty string' : dumpText(v))).join(', '), mono: true }),
  custom: ({ label, content }: RayContentCustom) => {
    if (label === 'Text') return { text: markupText(String(content ?? '')) }
    // ->html(), ->image() and the like are markup: their name says more.
    const isMarkup = !!label && typeof content === 'string' && content.includes('<')
    return isMarkup ? {} : { text: dumpText(content), mono: !label }
  },
  executed_query: (c: RayContentSQL) => ({ text: c.sql, mono: true, note: c.time ? ms(c.time) : '' }),
  exception: (c: RayContentException) => ({ text: c.class, note: c.message, tone: 'err' }),
  mailable: (c: RayContentMail) => ({
    text: c.subject,
    note: c.to?.[0]?.email && `to ${c.to[0].email}`
  }),
  eloquent_model: (c: RayContentEloquent) => ({ text: c.class_name, mono: true }),
  application_log: (c: { value?: string }) => ({ text: dumpText(c.value) }),
  view: (c: RayContentView) => ({ text: c.view_path_relative_to_project_root || c.view_path, mono: true }),
  event: (c: RayContentEvent) => ({ text: c.name, mono: true }),
  job_event: (c: RayContentJob) => ({ text: jobName(c.job), mono: true, note: c.event_name }),
  carbon: (c: RayContentCarbon) => ({ text: c.formatted, note: c.timezone }),
  measure: (c: RayContentMeasure) =>
    c.is_new_timer ? { text: 'Timer started' } : { text: `+ ${ms(c.time_since_last_call)}`, note: `${ms(c.total_time)} in all` },
  notify: (c: RayContentNotify) => ({ text: c.value }),
  create_lock: (c: RayContentLock) => ({ note: c.state ?? 'waits for you' }),
  table: (c: { label?: string }) => ({ text: c.label }),
  trace: (c: RayContentFrames) => ({ text: c.frames ? `${c.frames.length} steps` : '' }),
  caller: (c) => ({ text: filePlace(frameOf(c)?.file_name, frameOf(c)?.line_number), mono: true })
}

const isCount = (p?: RayPayload) =>
  p?.type === 'custom' && (p.content as RayContentCustom)?.label === 'Count'

const MODIFIERS = ['label', 'color', 'size', 'hide']

export const raySummary = ({ payloads }: RayDump): EventSummary => {
  const list = payloads ?? []
  const first: RayPayload | undefined = list.find((p) => !MODIFIERS.includes(p.type)) ?? list[0]
  // ->count() adds a payload for each call: the last one has the number.
  const main = isCount(first) ? list.filter(isCount).at(-1) : first
  const label = (list.find((p) => p.type === 'label')?.content as RayContentLabel)?.label
  const { text = '', mono, note, tone } = (main?.content && SAYS[main.type]?.(main.content as never)) || {}
  // Without its own label: rayTitle gives that one first.
  const name = rayTitle(list.filter((p) => p.type !== 'label'))
  const place = filePlace(main?.origin?.file, main?.origin?.line_number)
  return {
    kind: 'Ray',
    title: label || text || name,
    line: ['Ray', name !== 'Value' && name.toLowerCase(), note, place].filter(Boolean).join(', '),
    mono: !label && !!text && mono,
    tone,
    code: label && text ? text : undefined,
    same: place ? `${name} ${label ?? ''} ${place}` : undefined
  }
}
