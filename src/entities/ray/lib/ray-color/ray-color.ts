// Ray's colors (->green(), ->orange(), ->red(), ->purple(), ->blue(),
// ->gray()) as literal class names. Tailwind keeps only classes it can read in
// the source; building `text-${color}-500` at runtime needed a safelist that
// put every text-* class (6653 of them) into the CSS.
const RAY_TEXT_COLORS: Record<string, string> = {
  green: 'text-green-700 dark:text-green-400',
  orange: 'text-orange-700 dark:text-orange-400',
  red: 'text-red-700 dark:text-red-400',
  purple: 'text-purple-700 dark:text-purple-400',
  blue: 'text-blue-700 dark:text-blue-400',
}

// The bar beside a colored item: Ray marks the whole entry, and a snippet or a
// dump keeps its own text color, so the text class alone often showed nothing.
const RAY_BORDER_COLORS: Record<string, string> = {
  green: 'border-green-500',
  orange: 'border-orange-500',
  red: 'border-red-500',
  purple: 'border-purple-500',
  blue: 'border-blue-500',
  gray: 'border-gray-400',
}

// Gray and unknown colors keep the default text color.
export const rayColorClass = (color?: string | null): string[] => {
  const cls = color ? RAY_TEXT_COLORS[color] : undefined
  return cls ? cls.split(' ') : []
}

// Unknown colors get no bar.
export const rayColorBorderClass = (color?: string | null): string[] => {
  const cls = color ? RAY_BORDER_COLORS[color] : undefined
  return cls ? [cls] : []
}
