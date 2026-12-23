// The project the SMS came to: its thread holds SMS of that project only.
export interface SmsMeta { project: string | null }

export interface SmsPayload {
  from: string
  to: string
  message: string
  gateway: string
  warnings?: string[]
}
