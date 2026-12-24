// The three looks of the app (#12430, plan #12454). «today» is the look the
// app always had, «a» the calm one, «b» the desk.
export const LOOKS = ['today', 'a', 'b'] as const
export type Look = (typeof LOOKS)[number]

// Who never chose a look gets this one.
export const LOOK_DEFAULT: Look = 'today'

// Not finished yet: Settings mark them «Preview».
export const LOOK_PREVIEWS: readonly Look[] = ['a', 'b']

// A skin is the colours (assets/skins/palette.mjs). «a» and «b» share one.
export type Skin = 'today' | 'brand'
export const LOOK_SKINS: Record<Look, Skin> = { today: 'today', a: 'brand', b: 'brand' }
