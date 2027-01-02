import { unixClock } from '@/shared/lib/formats/clock'
// «14:02:11.482» in the browser's time zone: events of one request come
// within milliseconds of each other. The server gives seconds as a float.
export const formatClock = (timestamp: number): string => unixClock(timestamp, 'ms')
