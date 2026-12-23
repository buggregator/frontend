// Runs of a live refresh never overlap: calls made during a run become one more
// run after it, with the last arguments. So a slow server gets no pile of
// requests, and an older answer cannot land over a newer one.
export const oneAtATime = <A extends unknown[]>(run: (...args: A) => Promise<void>) => {
  let isRunning = false
  let next: A | null = null

  return async (...args: A) => {
    next = args
    if (isRunning) return
    isRunning = true
    try {
      while (next) {
        const now: A = next
        next = null
        await run(...now)
      }
    } finally {
      isRunning = false
    }
  }
}
