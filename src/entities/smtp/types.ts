export interface SMTPUser {
  name?: string,
  email: string,
}

// Another version of the body (Apple Watch, AMP, calendar, delivery report…),
// in message order (#6829). Absent on an ordinary message.
export interface SMTPPart {
  type: string,
  label: string,
  content: string,
  size: number,
  truncated?: boolean,
}

export interface SMTPCalendarPerson {
  name?: string,
  email?: string,
}

export interface SMTPCalendarAttendee extends SMTPCalendarPerson {
  status?: string,
  role?: string,
}

// The invite from a text/calendar part or an .ics attachment. Times: RFC 3339
// when the zone is known; local `2026-12-03T14:00:00` + `tz` when it is not;
// `2026-12-05` when all_day.
export interface SMTPCalendar {
  summary: string,
  method?: string,
  start?: string,
  end?: string,
  tz?: string,
  all_day?: boolean,
  location?: string,
  description?: string,
  url?: string,
  status?: string,
  uid?: string,
  sequence?: string,
  rrule?: string,
  organizer?: SMTPCalendarPerson,
  attendees?: SMTPCalendarAttendee[],
}

// For the card of the feed: whose stamp the letter has, and what the search looks in.
export interface SmtpMeta {
  project: string | null,
  searchText: string,
}

export interface SMTP {
  // The Message-ID; null when the email has none.
  id: string | null,
  from?: SMTPUser[],
  reply_to?: SMTPUser[],
  subject: string,
  to?: SMTPUser[],
  cc?: SMTPUser[],
  // The server stores plain addresses.
  bcc?: Array<string | SMTPUser>,
  text: string,
  html: string,
  raw: string,
  // The list preview carries `{type, label}` only.
  parts?: Array<Pick<SMTPPart, 'type' | 'label'> & Partial<SMTPPart>>,
  calendar?: SMTPCalendar,
  // The list preview only (#12726): the beginning of the text, absent when
  // there is none. An older server sends none of the three.
  excerpt?: string,
  has_html?: boolean,
  // At most five names.
  attachments?: { count: number, names?: string[] },
  // SMTP mock rules (#531). rejected: what a rule answered at DATA (the mail
  // was received and is shown) or, for an attempt, the step that stopped it.
  // attempt: a rule stopped the mail before DATA, there is no body.
  // rejected_recipients: recipients refused at RCPT TO.
  rejected?: SmtpRejection,
  attempt?: boolean,
  rejected_recipients?: SmtpRejectedRecipient[],
}

// ---- SMTP mock rules (#531, buggregator/server modules/smtp/rules.go) ------

// The step of an SMTP session a rule answers, in session order.
export type SmtpStage = 'auth' | 'mail' | 'rcpt' | 'data'

// reply: answer with the rule's code; disconnect: close the connection;
// accept: answer as usual, only after the delay.
export type SmtpRuleAction = 'reply' | 'disconnect' | 'accept'

export type SmtpConditionField = 'from' | 'to' | 'subject' | 'header'

export type SmtpConditionOp = 'equals' | 'not_equals' | 'contains' | 'exists' | 'not_exists'

export interface SmtpRuleCondition {
  field: SmtpConditionField
  // header name, for field header
  name?: string
  op: SmtpConditionOp
  value?: string
}

export interface SmtpRuleReply {
  code: number
  // "5.1.1"; "" = none
  enhanced: string
  message: string
}

export interface SmtpRuleInput {
  // empty = every project
  project: string
  name: string
  stage: SmtpStage
  conditions: SmtpRuleCondition[]
  action: SmtpRuleAction
  reply: SmtpRuleReply
  delay_ms: number
  // % of matching steps the rule fires for, 1..100
  probability: number
  enabled: boolean
}

export interface SmtpRule extends SmtpRuleInput {
  id: string
  position: number
  // config (buggregator.yaml, read-only), api (UI, REST) or mcp
  source: string
  read_only: boolean
  created_at?: string
  updated_at?: string
}

// field → message, as the server's 422 answers it ("reply.code", "conditions.0").
export type SmtpRuleErrors = Record<string, string>

// What a rule did to a message: refused a step with a code, or dropped the
// connection.
export interface SmtpRejection {
  stage: SmtpStage
  action: 'reply' | 'disconnect'
  code?: number
  enhanced?: string
  message?: string
  rule_id: string
  rule_name: string
}

export interface SmtpRejectedRecipient extends SmtpRejection {
  email: string
}
