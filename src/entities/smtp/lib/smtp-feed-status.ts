import { computed, ref, type Ref } from 'vue'
import type { ServerEvent } from '@/shared/types'
import type { SMTP } from '../types'

// The SMTP feed filter (#531, design A): All · Accepted · Rejected. A mail
// with some recipients refused counts as rejected.

export type SmtpFeedStatus = 'all' | 'accepted' | 'rejected'

export const isRejectedMail = (event: ServerEvent<unknown>): boolean => {
  const p = (event.payload ?? {}) as Partial<SMTP>
  return !!(p.rejected || p.attempt || p.rejected_recipients?.length)
}

export const smtpStatusFilter = (status: SmtpFeedStatus) => (event: ServerEvent<unknown>): boolean => {
  if (status === 'all') return true
  return status === 'rejected' ? isRejectedMail(event) : !isRejectedMail(event)
}

// One filter for the page: the header sets it, the feed reads it.
const status = ref<SmtpFeedStatus>('all')

export const useSmtpFeedStatus = (events: Ref<ServerEvent<unknown>[]>) => {
  const mails = computed(() => events.value.filter((e) => e.type === 'smtp'))
  const rejected = computed(() => mails.value.filter(isRejectedMail).length)

  const options = computed(() => [
    { value: 'all' as const, label: 'All', count: mails.value.length },
    { value: 'accepted' as const, label: 'Accepted', count: mails.value.length - rejected.value },
    { value: 'rejected' as const, label: 'Rejected', count: rejected.value }
  ])

  const filter = computed(() => (status.value === 'all' ? undefined : smtpStatusFilter(status.value)))

  return { status, options, filter, rejected }
}
