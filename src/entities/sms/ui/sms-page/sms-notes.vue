<script lang="ts" setup>
import { computed } from 'vue'
import { EventNote } from '@/shared/ui'
import { plural } from '../../lib/sms-fact-rows'
import { missingFieldName, savesParts, type SmsFacts } from '../../lib/sms-facts'
import { invisibleName } from '../../lib/sms-parts'
import type { SmsPayload } from '../../types'

// What is wrong with the SMS, before anything else on its page.
type Props = {
  payload: SmsPayload
  facts: SmsFacts
}

const props = defineProps<Props>()

const NAMES: Record<string, string> = {
  twilio: 'Twilio',
  vonage: 'Vonage',
  plivo: 'Plivo',
  sinch: 'Sinch'
}
const gatewayName = computed(() => NAMES[props.payload.gateway] ?? 'The gateway')
const missing = computed(() => props.payload.warnings ?? [])

const TIMES = ['', '', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten']
const saving = computed(() => {
  const { count, plain } = props.facts
  if (!plain || !savesParts(props.facts)) return null
  return {
    lead: `${count.parts} parts cost ${TIMES[count.parts] ?? count.parts} times one SMS.`,
    without: count.foreign.map((c) => invisibleName(c) ?? c).join(' '),
    fits: plain.parts === 1 ? 'one' : plural(plain.parts, 'part')
  }
})
</script>

<template>
  <EventNote
    v-if="missing.length"
    tone="err"
    class="sms-note"
    data-test="sms-missing"
  >
    <b>{{ gatewayName }} would refuse this SMS.</b> Missing:
    <template
      v-for="(field, i) in missing"
      :key="field"
    >
      <template v-if="i">
        ,
      </template><code>{{ missingFieldName(field) }}</code>
    </template>. No phone would get it.
  </EventNote>
  <EventNote
    v-if="facts.unfilled.length"
    tone="err"
    class="sms-note"
    data-test="sms-unfilled"
  >
    <b>The template is not filled in.</b> The person would read
    <template
      v-for="(variable, i) in facts.unfilled"
      :key="variable"
    >
      <template v-if="i">
        ,
      </template><code>{{ variable }}</code>
    </template>.
  </EventNote>
  <EventNote
    v-if="saving"
    tone="warn"
    class="sms-note"
    data-test="sms-saving"
  >
    <b>{{ saving.lead }}</b> Without <code>{{ saving.without }}</code> the same text fits in {{ saving.fits }}.
  </EventNote>
</template>

<style lang="scss" scoped>
.sms-note {
  margin-bottom: 12px;
}
</style>
