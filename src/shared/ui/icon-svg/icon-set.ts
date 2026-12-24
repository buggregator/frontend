import { shallowRef } from 'vue'
import { ICON_STAND_INS, ICONS } from './icons'

type Drawings = Readonly<Record<string, readonly string[]>>
type IconSet = { icons: Drawings; accents: ReadonlySet<string> }

const TODAY: IconSet = { icons: ICONS, accents: new Set() }
const ICONS_BY_NAME: Drawings = ICONS
const STAND_INS: Readonly<Record<string, string>> = ICON_STAND_INS

const current = shallowRef(TODAY)
let wanted: IconSetName = 'today'

export type IconSetName = 'today' | 'brand'

// The set every IconSvg on the page draws from. src/app calls it with the skin;
// resolves when the set is on. A set that does not load leaves the icons as they are.
export const showIconSet = async (name: IconSetName) => {
  wanted = name
  if (name === 'today') {
    current.value = TODAY
    return
  }
  try {
    const { BRAND_ICONS, BRAND_ACCENTS } = await import('./icons-brand')
    // The look may have changed back while the chunk was loading.
    if (wanted === name) current.value = { icons: BRAND_ICONS, accents: BRAND_ACCENTS }
  } catch (error) {
    console.warn('The icons of this look did not load', error)
  }
}

// Undefined: not an interface icon, but a logo or a mark drawn in icon-svg.vue.
export const iconPaths = (name: string): readonly string[] | undefined => {
  const { icons } = current.value
  return icons[name] ?? ICONS_BY_NAME[name] ?? ICONS_BY_NAME[STAND_INS[name]]
}

// The last path of this icon may take the accent colour.
export const hasIconAccent = (name: string) => current.value.accents.has(name)

// For markup made outside Vue (the PHP dump). Undefined in today's look: such
// code has drawings of its own there.
export const iconMarkup = (name: string, size: number): string | undefined => {
  const paths = current.value === TODAY ? undefined : current.value.icons[name]
  return (
    paths &&
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${paths.map((d) => `<path d="${d}"/>`).join('')}</svg>`
  )
}
