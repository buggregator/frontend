import { describe, expect, it } from 'vitest'
import { ref } from 'vue'
import type { ServerEvent } from '@/shared/types'
import { isRejectedMail, useSmtpFeedStatus } from './smtp-feed-status'

const ev = (uuid: string, payload: object, type = 'smtp') => ({ uuid, type, project: null, timestamp: 0, payload }) as ServerEvent<unknown>
const r = { stage: 'rcpt', action: 'reply', code: 452, rule_id: 'x', rule_name: '' }

describe('SMTP feed status filter', () => {
  const events = ref([
    ev('ok', { subject: 'fine' }),
    ev('rej', { rejected: { ...r, stage: 'data' } }),
    ev('att', { attempt: true, rejected: r }),
    ev('part', { rejected_recipients: [{ ...r, email: 'a@b' }] }),
    ev('log', {}, 'monolog')
  ])

  it('partly refused mails count as rejected', () => {
    expect(isRejectedMail(events.value[3])).toBe(true)
    expect(isRejectedMail(events.value[0])).toBe(false)
  })

  it('counts All · Accepted · Rejected over mails only and filters', () => {
    const s = useSmtpFeedStatus(events)
    expect(s.options.value.map((o) => o.count)).toEqual([4, 1, 3])
    expect(s.filter.value).toBeUndefined()
    s.status.value = 'rejected'
    expect(events.value.filter(s.filter.value!).map((e) => e.uuid)).toEqual(['rej', 'att', 'part'])
    s.status.value = 'accepted'
    expect(events.value.filter((e) => e.type === 'smtp').filter(s.filter.value!).map((e) => e.uuid)).toEqual(['ok'])
    s.status.value = 'all'
  })
})
