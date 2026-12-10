
export const THEME_MODES = {
  LIGHT: "light",
  DARK: "dark",
  SYSTEM: "system",
} as const;

// The left menu layouts (#9245, design #9236). A: an «Observe» group (Errors,
// Traces, Logs across sources) above the menu by SDK. B: the menu by data kind
// only. C: one «Observability» screen.
export const NAV_VARIANTS = ['a', 'b', 'c'] as const;
export type NavVariant = (typeof NAV_VARIANTS)[number];
export const NAV_VARIANT_DEFAULT: NavVariant = 'a';

