import type { RayContentLabel, RayPayload } from '../types'

const KINDS: Record<string, string> = {
  log: 'Value', custom: 'Value', caller: 'Caller', carbon: 'Date', trace: 'Stack', measure: 'Time',
  notify: 'Notification', mailable: 'Mail', executed_query: 'Query', application_log: 'Log',
  eloquent_model: 'Model', job_event: 'Job', create_lock: 'Pause', separator: 'Line', new_screen: 'New screen'
}

// A payload changes another one (->green(), ->label()): not a kind of its own.
const NOT_A_KIND = ['label', 'color', 'size', 'hide']

const nameOf = ({ type, content }: RayPayload) => {
  // ray()->html(), ->image(), ->json() say what they are in the label.
  const label = type === 'custom' && (content as RayContentLabel)?.label
  if (label) return String(label)
  const text = KINDS[type] ?? type.replace(/_/g, ' ')
  return text.charAt(0).toUpperCase() + text.slice(1)
}

// ->label('Cart') names the dump; without one the kind of its first payload.
export const rayTitle = (payloads: RayPayload[]): string => {
  const label = payloads.find((p) => p.type === 'label' && (p.content as RayContentLabel)?.label)
  if (label) return String((label.content as RayContentLabel).label)
  const first = payloads.find((p) => p.type && !NOT_A_KIND.includes(p.type)) ?? payloads[0]
  return first?.type ? nameOf(first) : 'Ray'
}
