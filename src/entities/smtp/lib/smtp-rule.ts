import type {
  SmtpConditionField,
  SmtpConditionOp,
  SmtpRule,
  SmtpRuleAction,
  SmtpRuleCondition,
  SmtpRuleErrors,
  SmtpRuleInput,
  SmtpStage
} from '../types'

// SMTP mock rules (#531): what the editor knows about the rule model. The
// limits and messages follow the server (modules/smtp/rules.go) so a rule
// the form accepts is one the server accepts.

export const MAX_RULE_DELAY = 60000
export const MAX_RULE_CONDITIONS = 20

export type SmtpStageInfo = {
  id: SmtpStage
  // the SMTP command the client sends
  label: string
  // what the server knows at this step
  knows: string
  // one line under the strip for the picked step
  hint: string
}

// In session order (CONNECT/EHLO come before AUTH and cannot be answered).
export const SMTP_STAGES: SmtpStageInfo[] = [
  {
    id: 'auth',
    label: 'AUTH',
    knows: 'Login only',
    hint: 'At AUTH the server knows only the login (the project). No sender, no recipients yet.'
  },
  {
    id: 'mail',
    label: 'MAIL FROM',
    knows: 'Sender',
    hint: 'At MAIL FROM the server knows the sender. Recipients, subject and headers come later.'
  },
  {
    id: 'rcpt',
    label: 'RCPT TO',
    knows: 'Sender + this recipient',
    hint:
      'At RCPT TO the server knows only the envelope. Subject and headers come later, at DATA. ' +
      'Checked per recipient: other recipients of the same mail still get 250.'
  },
  {
    id: 'data',
    label: 'DATA',
    knows: 'Whole mail: subject, headers',
    hint: 'At DATA the server has the whole mail. A reply here comes after the client sent the body.'
  }
]

const STAGE_ORDER: Record<SmtpStage, number> = { auth: 0, mail: 1, rcpt: 2, data: 3 }

export const stageInfo = (stage: SmtpStage): SmtpStageInfo =>
  SMTP_STAGES.find((s) => s.id === stage) ?? SMTP_STAGES[3]

export const STAGE_SHORT: Record<SmtpStage, string> = {
  auth: 'AUTH',
  mail: 'MAIL',
  rcpt: 'RCPT',
  data: 'DATA'
}

export const CONDITION_FIELDS: { id: SmtpConditionField; label: string; from: SmtpStage }[] = [
  { id: 'from', label: 'Sender', from: 'mail' },
  { id: 'to', label: 'Recipient', from: 'rcpt' },
  { id: 'subject', label: 'Subject', from: 'data' },
  { id: 'header', label: 'Header', from: 'data' }
]

export const CONDITION_OPS: { id: SmtpConditionOp; label: string }[] = [
  { id: 'equals', label: 'matches mask' },
  { id: 'not_equals', label: 'does not match' },
  { id: 'contains', label: 'contains' },
  { id: 'exists', label: 'is present' },
  { id: 'not_exists', label: 'is missing' }
]

export const opTakesValue = (op: SmtpConditionOp) => op !== 'exists' && op !== 'not_exists'

/** The first stage at which a field is known. */
export const fieldStage = (field: SmtpConditionField): SmtpStage =>
  CONDITION_FIELDS.find((f) => f.id === field)?.from ?? 'data'

/** Why a field cannot be checked at a stage; '' when it can (server: normalize). */
export const fieldStageError = (field: SmtpConditionField, stage: SmtpStage): string => {
  switch (field) {
    case 'from':
      return STAGE_ORDER[stage] < STAGE_ORDER.mail ? 'The sender is known from MAIL FROM on.' : ''
    case 'to':
      return STAGE_ORDER[stage] < STAGE_ORDER.rcpt ? 'The recipient is known from RCPT TO on.' : ''
    case 'subject':
      return stage !== 'data'
        ? `Subject is known only at DATA. At ${stageInfo(stage).label} the server has only the envelope.`
        : ''
    case 'header':
      return stage !== 'data'
        ? `Headers are known only at DATA. At ${stageInfo(stage).label} the server has only the envelope.`
        : ''
  }
  return ''
}

/** The latest stage the conditions need: where a misplaced condition can move the rule. */
export const neededStage = (conditions: SmtpRuleCondition[]): SmtpStage =>
  conditions.reduce<SmtpStage>(
    (at, c) => (STAGE_ORDER[fieldStage(c.field)] > STAGE_ORDER[at] ? fieldStage(c.field) : at),
    'auth'
  )

// Quick codes: 4xx = try again later, 5xx = permanent. Enhanced code and text
// are filled when a chip is picked.
export const QUICK_CODES: { code: number; enhanced: string; message: string }[] = [
  { code: 421, enhanced: '4.4.2', message: 'Service not available, closing channel' },
  { code: 450, enhanced: '4.2.0', message: 'Mailbox busy' },
  { code: 451, enhanced: '4.3.0', message: 'Try again later' },
  { code: 452, enhanced: '4.2.2', message: 'Mailbox full' },
  { code: 454, enhanced: '4.7.0', message: 'Temporary authentication failure' },
  { code: 535, enhanced: '5.7.8', message: 'Authentication credentials invalid' },
  { code: 550, enhanced: '5.1.1', message: 'User unknown' },
  { code: 552, enhanced: '5.3.4', message: 'Message too big' },
  { code: 554, enhanced: '5.7.1', message: 'Message rejected' }
]

export type CodeTone = 'temp' | 'perm' | 'drop' | 'accept'

export const codeTone = (action: SmtpRuleAction | 'disconnect', code?: number): CodeTone => {
  if (action === 'disconnect') return 'drop'
  if (action === 'accept') return 'accept'
  return code && code >= 500 ? 'perm' : 'temp'
}

/** «4xx: temporary…», the plain-words meaning of a code. */
export const codeMeaning = (code?: number): string => {
  if (!code) return ''
  return code >= 500
    ? '5xx = permanent. A real server means: do not retry this mail.'
    : '4xx = temporary. A real server would ask to retry later.'
}

export const delayText = (ms: number): string => {
  if (!ms) return ''
  if (ms < 1000) return `${ms} ms`
  const s = ms / 1000
  return `${Number.isInteger(s) ? s : s.toFixed(1)} s`
}

/** «452 4.2.2 Mailbox full» / «drop» / «accept». */
export const replyText = (rule: Pick<SmtpRuleInput, 'action' | 'reply'>): string => {
  if (rule.action === 'disconnect') return 'drop'
  if (rule.action === 'accept') return 'accept'
  return [rule.reply.code || '', rule.reply.enhanced, rule.reply.message].filter(Boolean).join(' ')
}

/** What the client gets: «452 4.2.2 Mailbox full after 2 s». */
export const clientSees = (rule: Pick<SmtpRuleInput, 'action' | 'reply' | 'delay_ms' | 'stage'>): string => {
  const wait = rule.delay_ms ? ` after ${delayText(rule.delay_ms)}` : ''
  if (rule.action === 'disconnect') return `connection closed${wait}, no reply`
  if (rule.action === 'accept') return `250 OK${wait}`
  return `${replyText(rule)}${wait}`
}

const CONDITION_OP_TEXT: Record<SmtpConditionOp, string> = {
  equals: '',
  not_equals: '≠ ',
  contains: '~ ',
  exists: 'exists',
  not_exists: 'missing'
}

/** «to *@full.example.com», «subject ~ Invoice», «header X-Tag exists». */
export const conditionText = (c: SmtpRuleCondition): string => {
  const what = c.field === 'header' ? `header ${c.name || '?'}` : c.field
  if (!opTakesValue(c.op)) return `${what} ${CONDITION_OP_TEXT[c.op]}`
  return `${what} ${CONDITION_OP_TEXT[c.op]}${c.value ?? ''}`
}

/** One line for the list: the first condition, «+N» for the rest, «any mail» for none. */
export const conditionsSummary = (conditions: SmtpRuleCondition[]): string => {
  if (!conditions.length) return 'any mail'
  const first = conditionText(conditions[0])
  return conditions.length > 1 ? `${first} +${conditions.length - 1}` : first
}

export const sourceLabel = (source: string): string => (source === 'config' ? 'yaml' : source)

export const emptyRule = (project = ''): SmtpRuleInput => ({
  project,
  name: '',
  stage: 'rcpt',
  conditions: [],
  action: 'reply',
  reply: { code: 451, enhanced: '4.3.0', message: 'Try again later' },
  delay_ms: 0,
  probability: 100,
  enabled: true
})

export const toInput = (rule: SmtpRule): SmtpRuleInput => ({
  project: rule.project,
  name: rule.name,
  stage: rule.stage,
  conditions: (rule.conditions ?? []).map((c) => ({ ...c })),
  action: rule.action,
  reply: { ...rule.reply },
  delay_ms: rule.delay_ms,
  probability: rule.probability || 100,
  enabled: rule.enabled
})

// Ready rules for the empty list (design A, states).
export const RULE_TEMPLATES: { id: string; title: string; note: string; input: () => SmtpRuleInput }[] = [
  {
    id: 'mailbox-full',
    title: '452 4.2.2',
    note: 'Mailbox full · at RCPT',
    input: () => ({
      ...emptyRule(),
      name: 'mailbox-full',
      stage: 'rcpt',
      reply: { code: 452, enhanced: '4.2.2', message: 'Mailbox full' }
    })
  },
  {
    id: 'try-again',
    title: '451 4.3.0',
    note: 'Try again later · 30 %',
    input: () => ({
      ...emptyRule(),
      name: 'flaky-relay',
      stage: 'data',
      probability: 30,
      reply: { code: 451, enhanced: '4.3.0', message: 'Try again later' }
    })
  },
  {
    id: 'user-unknown',
    title: '550 5.1.1',
    note: 'User unknown · at RCPT',
    input: () => ({
      ...emptyRule(),
      name: 'unknown-user',
      stage: 'rcpt',
      reply: { code: 550, enhanced: '5.1.1', message: 'User unknown' }
    })
  },
  {
    id: 'drop',
    title: 'drop',
    note: 'Drop connection · at DATA',
    input: () => ({
      ...emptyRule(),
      name: 'drop-connection',
      stage: 'data',
      action: 'disconnect',
      reply: { code: 0, enhanced: '', message: '' }
    })
  }
]

const ENHANCED = /^[245]\.\d{1,3}\.\d{1,3}$/

/** The form's own checks, the same as the server's (keys as in its 422). */
export const validateRule = (input: SmtpRuleInput): SmtpRuleErrors => {
  const errors: SmtpRuleErrors = {}

  if (input.action === 'reply') {
    const code = input.reply.code
    if (!Number.isInteger(code) || code < 400 || code > 599) {
      errors['reply.code'] = 'A 4xx (try later) or 5xx (permanent) SMTP code.'
    }
    const enhanced = input.reply.enhanced.trim()
    if (enhanced && (!ENHANCED.test(enhanced) || enhanced[0] !== String(code)[0])) {
      errors['reply.enhanced'] = 'Looks like 4.2.2 and starts with the code’s first digit.'
    }
    const message = input.reply.message.trim()
    // the server counts bytes: «ü» is two, an emoji four
    if (new TextEncoder().encode(message).length > 512 || /[\r\n]/.test(message)) {
      errors['reply.message'] = 'One line, at most 512 bytes (UTF-8: letters like «ü» take 2).'
    }
  }

  if (!Number.isInteger(input.delay_ms) || input.delay_ms < 0 || input.delay_ms > MAX_RULE_DELAY) {
    errors.delay_ms = `From 0 to ${MAX_RULE_DELAY} ms.`
  } else if (input.action === 'accept' && input.delay_ms === 0) {
    errors.delay_ms = 'An accept rule only pauses: set a delay.'
  }

  if (!Number.isInteger(input.probability) || input.probability < 1 || input.probability > 100) {
    errors.probability = 'From 1 to 100 %.'
  }

  if (input.conditions.length > MAX_RULE_CONDITIONS) {
    errors.conditions = `At most ${MAX_RULE_CONDITIONS} conditions.`
  }
  input.conditions.forEach((c, i) => {
    const stageError = fieldStageError(c.field, input.stage)
    if (stageError) {
      errors[`conditions.${i}`] = stageError
    } else if (c.field === 'header' && (!c.name?.trim() || /[\s:]/.test(c.name.trim()))) {
      errors[`conditions.${i}`] = 'Give the header name, e.g. X-Mailer.'
    } else if (opTakesValue(c.op) && !(c.value ?? '').trim()) {
      errors[`conditions.${i}`] = 'Give a value, or pick «is present».'
    }
  })

  return errors
}

/** The body the server gets: trimmed, no value for presence checks, no reply for a drop. */
export const cleanRule = (input: SmtpRuleInput): SmtpRuleInput => ({
  ...input,
  project: input.project.trim(),
  name: input.name.trim(),
  reply:
    input.action === 'reply'
      ? {
          code: input.reply.code,
          enhanced: input.reply.enhanced.trim(),
          message: input.reply.message.trim()
        }
      : { code: 0, enhanced: '', message: '' },
  conditions: input.conditions.map((c) => {
    const out: SmtpRuleCondition = { field: c.field, op: c.op }
    if (c.field === 'header') out.name = (c.name ?? '').trim()
    if (opTakesValue(c.op)) out.value = (c.value ?? '').trim()
    return out
  })
})
