const number = (n: number) => n.toLocaleString('en-US')

// «500», or «13 of 500» when a filter leaves a part. Total not known: only the
// first number.
export const countText = (shown: number, total?: number | null) =>
  total == null || total === shown ? number(shown) : `${number(shown)} of ${number(total)}`
