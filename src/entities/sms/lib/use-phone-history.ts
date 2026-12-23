import { ref, watch, type Ref } from 'vue'
import { useApiRequest } from '@/shared/lib/api-request'
import { REST_API_URL } from '@/shared/lib/io'
import { logger } from '@/shared/lib/logger'
import { EventTypes, type NormalizedEvent, type ServerEvent } from '@/shared/types'
import type { SmsMeta, SmsPayload } from '../types'
import { normalizeSmsEvent } from './normalize-sms-event'
import { phoneMessage, recipients, type PhoneMessage } from './phone'

// The server has no search over SMS: the newest ones are read and those to the
// same number are kept here.
const LIMIT = 500

type Answer = { data?: ServerEvent<SmsPayload>[]; meta?: { limit?: number } }

export type PhoneHistory = {
  state: 'loading' | 'ready' | 'failed'
  // SMS the app sent to the same number before this one.
  earlier: PhoneMessage[]
  // The server cut the list: there can be more.
  isCut: boolean
}

/**
 * Earlier SMS to the same number. The page never waits for them: until they
 * come, or when they fail, the phone holds the open SMS only.
 */
export const usePhoneHistory = (event: Ref<NormalizedEvent<SmsPayload, SmsMeta>>): Ref<PhoneHistory> => {
  const request = useApiRequest()
  const history = ref<PhoneHistory>({ state: 'loading', earlier: [], isCut: false })

  const load = async ({ id, date, payload: { to }, meta }: NormalizedEvent<SmsPayload, SmsMeta>): Promise<PhoneHistory> => {
    const [phone] = recipients(to)
    if (!phone || !date) return { state: 'ready', earlier: [], isCut: false }

    const params = new URLSearchParams({
      type: EventTypes.Sms,
      window: 'all',
      // The server keeps microseconds, the date only milliseconds.
      to: String((date.getTime() + 1) / 1000),
      limit: String(LIMIT)
    })
    // Its own project, not the one chosen in the header.
    if (meta?.project) params.set('project', meta.project)

    const { data, meta: list } = await request<Answer>(`${REST_API_URL}/api/events/preview?${params}`)
    if (!Array.isArray(data)) throw new Error('Unexpected answer from the server')

    const earlier = data
      .map(normalizeSmsEvent)
      .filter((e) => e.id !== id && recipients(e.payload?.to).includes(phone) && !!e.payload.message && !!e.date && e.date <= date)
      .map(phoneMessage)

    return { state: 'ready', earlier, isCut: data.length >= Math.min(list?.limit || LIMIT, LIMIT) }
  }

  watch(
    () => event.value.id,
    async (id) => {
      history.value = { state: 'loading', earlier: [], isCut: false }
      const loaded = await load(event.value).catch((e): PhoneHistory => {
        logger(['UI: Failed to load earlier SMS', e])
        return { state: 'failed', earlier: [], isCut: false }
      })
      // Another SMS was opened meanwhile.
      if (id === event.value.id) history.value = loaded
    },
    { immediate: true }
  )

  return history
}
