import { shortNumber } from './duration-kinds'

// The ways a size is written beside `formatFileSize`, the one of most pages.
// Side by side until one rule is chosen, as the durations.

const KB = 1024
const MB = KB * KB

/** No unit above `top`: «512 B», «128.0 KB», and of MB «1500.0 MB». */
export const sizeUpTo = (bytes: number, top: 'KB' | 'MB'): string => {
  if (bytes < KB) return `${bytes} B`
  return top === 'KB' || bytes < MB ? `${(bytes / KB).toFixed(1)} KB` : `${megabytes(bytes)} MB`
}

/** The number alone, the unit stands once: «12.3 of 41.0 MB». */
export const megabytes = (bytes: number): string => (bytes / MB).toFixed(1)

/** Nothing after the point: «64 KB», «512 bytes». */
export const wholeSize = (bytes: number): string => (bytes >= KB ? `${Math.round(bytes / KB)} KB` : `${bytes} bytes`)

const UNITS = ['B', 'KB', 'MB', 'GB']
/** A zero after the point is left out, small ones keep a digit: «164.8 KB», «2 MB». */
export const shortSize = (bytes: number): string => {
  let value = Math.abs(bytes)
  let unit = 0
  while (value >= KB && unit < UNITS.length - 1) {
    value /= KB
    unit++
  }
  return `${shortNumber(value)} ${UNITS[unit]}`
}
