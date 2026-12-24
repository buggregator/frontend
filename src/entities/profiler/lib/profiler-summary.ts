import type { EventSummary } from '@/shared/types'
import type { Profiler } from '../types'
import { profileFacts, profileTitle } from './profile-facts'

export const profilerSummary = (payload: Profiler): EventSummary => ({
  kind: 'Profile',
  title: profileTitle(payload),
  line: profileFacts(payload)
    .slice(0, 3)
    .map(({ label, value }) => `${label.toLowerCase().replace('cpu', 'CPU')} ${value}`)
    .join(', ')
})
