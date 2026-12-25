let isFirstList = true

/**
 * The pages next to this one in the history, the one ahead first; none on a
 * list the browser itself has just loaded: the history outlives a reload, and
 * F5 is no way back.
 */
export const wayBack = (): string[] => {
  const [loaded] = performance.getEntriesByType?.('navigation') ?? []
  const isLoad = isFirstList && !!loaded && new URL(loaded.name).pathname === window.location.pathname
  isFirstList = false
  if (isLoad) return []
  const { forward, back } = window.history.state ?? {}
  return [forward, back].map((path) => (typeof path === 'string' ? path : ''))
}
