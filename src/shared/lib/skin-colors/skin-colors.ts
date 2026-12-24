import { useMutationObserver } from '@vueuse/core'

// A canvas cannot read a CSS variable: it gets the colour itself, and must be
// drawn again when the theme or the skin changes.

// A shade of the palette (skins/palette.mjs) as it is now: «gray-800» → rgb(31, 41, 55).
export const paletteColor = (shade: string, alpha = 1): string => {
  const value = getComputedStyle(document.documentElement).getPropertyValue(`--${shade}`).trim()
  const [r, g, b] = value ? value.split(/\s+/) : ['0', '0', '0']
  return alpha === 1 ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${alpha})`
}

export const isDarkTheme = (): boolean => document.documentElement.classList.contains('dark')

const shownLook = () => `${isDarkTheme()} ${document.documentElement.dataset.skin}`

// The menu keeps classes of its own on <html>: only another theme or skin counts.
export const onSkinChange = (redraw: () => void) => {
  let shown = shownLook()
  return useMutationObserver(
    () => document.documentElement,
    () => {
      if (shownLook() === shown) return
      shown = shownLook()
      redraw()
    },
    { attributes: true, attributeFilter: ['class', 'data-skin'] }
  )
}
