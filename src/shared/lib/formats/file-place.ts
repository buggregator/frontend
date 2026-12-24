/** «src/Cart.php:27»: the end of a path says where it is, and it fits a row. */
export const filePlace = (file?: string | null, line?: number | null): string => {
  if (!file) return ''
  const name = file.split(/[\\/]/).filter(Boolean).slice(-2).join('/')
  return line ? `${name}:${line}` : name
}
