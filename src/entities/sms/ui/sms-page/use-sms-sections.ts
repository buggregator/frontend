import { computed, ref, toValue, type MaybeRefOrGetter } from 'vue'
import type { NormalizedEvent } from '@/shared/types'
import type { EventSection } from '@/shared/ui'
import { phoneMessage } from '../../lib/phone'
import { smsFactRows } from '../../lib/sms-fact-rows'
import { smsFacts } from '../../lib/sms-facts'
import type { TextCuts } from '../../lib/text-cut'
import { usePhoneHistory } from '../../lib/use-phone-history'
import type { SmsMeta, SmsPayload } from '../../types'
import { SmsFacts } from '../sms-facts'
import { SmsPhones } from '../sms-phones'
import { SmsText } from '../sms-text'

// The parts of an SMS, for any page that shows one. All of them stand one under
// another: there is nothing to choose between.
export const useSmsSections = (source: MaybeRefOrGetter<NormalizedEvent<SmsPayload, SmsMeta>>) => {
  const event = computed(() => toValue(source))
  const payload = computed(() => event.value.payload)
  const message = computed(() => phoneMessage(event.value))
  const facts = computed(() => smsFacts(payload.value))
  const history = usePhoneHistory(event)
  // Where each phone cuts the text: SmsCutProbe measures it.
  const cuts = ref<TextCuts>({ ios: {}, android: {} })

  const sections = computed<EventSection[]>(() => {
    const shared = { facts: facts.value, cuts: cuts.value }
    return [
      { id: 'facts', label: 'Facts', component: SmsFacts, props: { rows: smsFactRows(payload.value, facts.value, cuts.value) }, place: 'top' },
      { id: 'phones', label: 'On the phone', component: SmsPhones, props: { ...shared, message: message.value, to: payload.value.to, history: history.value }, place: 'top' },
      { id: 'text', label: 'Text', component: SmsText, props: { ...shared, message: message.value.message }, place: 'top' }
    ]
  })

  return { sections, message, facts, cuts }
}
