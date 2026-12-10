import type { RayContentColor, RayContentSize, RayPayload } from '../../types'

export type RayItemSize = 'sm' | 'lg'

export type RayItem = {
  payload: RayPayload
  color?: string
  size?: RayItemSize
}

export type RayModifiers = {
  color?: string
  size?: RayItemSize
}

// Ray sends ->color() and ->size() (->green(), ->large()…) as follow-up
// requests with the uuid of the dump they change; the server appends them to
// that event's payloads. They style what came before them, never a card of their own.
const MODIFIER_TYPES = ['color', 'size']
// Layout payloads draw a line or a break: color and size do not apply to them.
const LAYOUT_TYPES = ['separator', 'new_screen']

const isRaySize = (size: unknown): size is RayItemSize => size === 'sm' || size === 'lg'

export const isRayModifier = (payload: RayPayload): boolean => MODIFIER_TYPES.includes(payload.type)

// The payloads to render, each with the color and size of the modifiers that
// follow it (the last one wins, as in Ray). `modifiers` keeps those that had
// nothing to apply to, e.g. a bare ray()->green().
export const buildRayItems = (payloads: RayPayload[]): { items: RayItem[]; modifiers: RayModifiers } => {
  const items: RayItem[] = []
  const modifiers: RayModifiers = {}

  payloads.forEach((payload) => {
    if (!isRayModifier(payload)) {
      items.push({ payload })
      return
    }

    const targets = items.filter((item) => !LAYOUT_TYPES.includes(item.payload.type))
    if (payload.type === 'color') {
      const color = (payload.content as RayContentColor)?.color
      if (!color) return
      targets.forEach((item) => (item.color = color))
      if (!targets.length) modifiers.color = color
    } else {
      // Ray's sizes are 'sm' and 'lg'; anything else is the normal size.
      const raw = (payload.content as RayContentSize)?.size
      const size = isRaySize(raw) ? raw : undefined
      targets.forEach((item) => (item.size = size))
      if (!targets.length) modifiers.size = size
    }
  })

  return { items, modifiers }
}
