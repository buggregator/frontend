// Small helpers of the rule form's fields.

export const valueOf = (e: Event): string => (e.target as HTMLInputElement).value

/** The id of a field's error text, while it has one. */
export const errorId = (errors: Record<string, string>, key: string): string | undefined =>
  errors[key] ? `proxy-err-${key}` : undefined

// An emptied number is kept as NaN: shown empty, refused on save.
export const toNumber = (text: string): number => (text.trim() === '' ? Number.NaN : Number(text))
export const shownNumber = (n: number): string => (Number.isNaN(n) ? '' : String(n))
