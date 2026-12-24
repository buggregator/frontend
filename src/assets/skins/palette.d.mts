export type Shades = Record<string, string>
export type Palette = Record<'gray' | 'blue' | 'rose' | 'amber' | 'green', Shades>

export declare const SKINNED_FAMILIES: (keyof Palette)[]
export declare const PALETTES: Record<'today' | 'brand', Record<'light' | 'dark', Palette>>
export declare const paletteRules: Record<string, Record<string, string>>
export declare const skinnedColors: Record<keyof Palette, Shades>
export declare const skinnedTextColors: Record<string, Shades>
