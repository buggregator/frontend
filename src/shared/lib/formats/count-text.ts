/** «12,480». */
export const numberText = (n: number) => n.toLocaleString('en-US')

// «500», or «13 of 500» when a filter leaves a part. Total not known: only the
// first number.
export const countText = (shown: number, total?: number | null) =>
  total == null || total === shown ? numberText(shown) : `${numberText(shown)} of ${numberText(total)}`

/** The word alone, where the number stands apart: «call», «calls», «queries». */
export const wordOf = (n: number, one: string, many = `${one}s`) => (n === 1 ? one : many)

/** «1 call», «12,480 calls». */
export const countOf = (n: number, one: string, many?: string) => `${numberText(n)} ${wordOf(n, one, many)}`

/** «12480 calls»: the places that never grouped the digits. */
export const plainCountOf = (n: number, one: string, many?: string) => `${n} ${wordOf(n, one, many)}`

/** After «per» or «in the last»: «minute», «10 minutes». */
export const stepOf = (n: number, one: string) => (n === 1 ? one : plainCountOf(n, one))
