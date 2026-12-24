import type { KeyValue } from './types'

// A row is there only for what was sent: 0 and false are values, too.
export const isSet = ({ value }: KeyValue) => value !== undefined && value !== null && value !== ''
