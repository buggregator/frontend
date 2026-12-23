// What counts as «a character used as an icon». Used by the ESLint rule
// no-text-icons (templates, scripts, <style> blocks) and by its spec, which
// also reads the .scss and .json files ESLint does not.

// Arrows, technical signs, shapes, dingbats, circled operators, emoji. The key
// names ⇧ ⌘ ⌥ are not here: they are what the key says.
const ICON_CHARS =
  /[\u2190-\u21E6\u21E8-\u21FF\u2261\u2295-\u229D\u22EE\u22EF\u2300-\u2317\u2319-\u2324\u2326-\u23FF\u2460-\u24FF\u25A0-\u27BF\u27F0-\u27FF\u2900-\u297F\u2A2F\u2B00-\u2BFF\u{1F000}-\u{1FAFF}]/u

// Arrow keys in a hint: «Alt+↑/↓», «j/k or ↑/↓», «↑↓ choose», «← or →».
const KEY_HINTS = /(?:Ctrl|Alt|Shift)\+[↑↓←→](?:\/[↑↓←→])?|↑\/?↓|[↑←] or [↓→]/g

// «×» is an icon unless it multiplies: «×6», «1440×900».
const TIMES = /(?<!\d\s?)×(?!\s?\d)/

export const findTextIcon = (text) => {
  const rest = text.replace(KEY_HINTS, '')
  return (rest.match(ICON_CHARS) ?? rest.match(TIMES))?.[0]
}

// Plain signs are icons only alone in their element…
export const findLoneSign = (text) => /^\s*([+−x!?i‹›«»•])\s*$/.exec(text)?.[1]

// …or beside a button's label: «+ New rule», «‹ Back», «Next ›».
export const findLabelSign = (text) => {
  const m = /^\s*(?:(\+)\s*|([‹«])\s+)[A-Za-z]|[A-Za-z]\s+([›»])\s*$/.exec(text)
  return m?.[1] ?? m?.[2] ?? m?.[3]
}

const decodeCss = (value) =>
  value.replace(/\\([0-9a-fA-F]{1,6})\s?/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))

/** Every `content: '…'` with an icon character: its offset and the character. */
export const findCssIcons = (css) =>
  [...css.matchAll(/\bcontent:\s*(['"])(.*?)\1/g)].flatMap((m) => {
    const text = decodeCss(m[2])
    const char = findTextIcon(text) ?? findLoneSign(text) ?? findLabelSign(text)
    return char ? [{ index: m.index, char }] : []
  })
