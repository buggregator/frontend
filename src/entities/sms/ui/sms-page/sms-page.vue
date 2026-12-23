<script lang="ts" setup>
import { useMediaQuery } from '@vueuse/core'
import moment from 'moment'
import { computed, ref, toRef } from 'vue'
import type { NormalizedEvent } from '@/shared/types'
import {
  EventDetailLayout,
  EventDetailSection,
  IconSvg,
  TableBase,
  TableBaseRow
} from '@/shared/ui'
import { phoneMessage, senderName } from '../../lib/phone'
import { rowTime } from '../../lib/phone-history'
import { smsFactRows } from '../../lib/sms-fact-rows'
import { smsFacts } from '../../lib/sms-facts'
import type { TextCuts } from '../../lib/text-cut'
import { usePhoneHistory } from '../../lib/use-phone-history'
import type { SmsMeta, SmsPayload } from '../../types'
import { SmsFacts } from '../sms-facts'
import { SmsGatewayBadge } from '../sms-gateway-badge'
import { SmsCutProbe, SmsPhones } from '../sms-phones'
import { SmsText } from '../sms-text'
import SmsWarnings from './sms-warnings.vue'

type Props = {
  event: NormalizedEvent<SmsPayload, SmsMeta>
}

const props = defineProps<Props>()

const payload = computed(() => props.event.payload)
const message = computed(() => phoneMessage(props.event))
const facts = computed(() => smsFacts(payload.value))
const history = usePhoneHistory(toRef(props, 'event'))

const date = computed(() =>
  props.event.date ? moment(props.event.date).format('DD.MM.YYYY HH:mm:ss') : ''
)
const relativeDate = computed(() => (props.event.date ? moment(props.event.date).fromNow() : ''))

const cuts = ref<TextCuts>({ ios: {}, android: {} })
const factRows = computed(() => smsFactRows(payload.value, facts.value, cuts.value))

// Phones first on a phone: the facts are a long column there.
const isNarrow = useMediaQuery('(max-width: 767px)')
</script>

<template>
  <EventDetailLayout class="sms-page">
    <template #header>
      <div class="sms-page__top">
        <h2 class="sms-page__title">
          SMS Message
        </h2>
        <SmsGatewayBadge :gateway="payload.gateway" />
      </div>
      <div class="sms-page__meta">
        <span class="sms-page__flow">
          <span class="sms-page__from">{{ senderName(message.from) }}</span>
          <IconSvg
            name="arrow-right"
            size="sm"
          /><span class="sr-only">to</span>
          <span class="sms-page__to">{{ payload.to || 'No recipient' }}</span>
        </span>
        <span
          v-if="date"
          class="sms-page__date"
        >{{ date }} ({{ relativeDate }})</span>
      </div>
    </template>

    <SmsCutProbe
      :from="message.from"
      :message="message.message"
      :time="rowTime(event.date, event.date)"
      :facts="facts"
      @measured="cuts = $event"
    />

    <SmsWarnings
      :gateway="payload.gateway"
      :missing="payload.warnings ?? []"
      :unfilled="facts.unfilled"
    />

    <SmsFacts
      v-if="!isNarrow"
      :rows="factRows"
    />
    <SmsPhones
      :message="message"
      :to="payload.to"
      :facts="facts"
      :cuts="cuts"
      :history="history"
      :is-strip="isNarrow"
    />
    <SmsFacts
      v-if="isNarrow"
      :rows="factRows"
    />

    <div class="sms-page__columns">
      <SmsText
        :message="message.message"
        :facts="facts"
        :cuts="cuts"
      />
      <EventDetailSection title="Details">
        <TableBase>
          <TableBaseRow
            title="From"
            :copy-value="payload.from"
          >
            {{ payload.from || 'missing' }}
          </TableBaseRow>
          <TableBaseRow
            title="To"
            :copy-value="payload.to"
          >
            {{ payload.to || 'missing' }}
          </TableBaseRow>
          <TableBaseRow title="Gateway">
            <SmsGatewayBadge :gateway="payload.gateway" />
          </TableBaseRow>
          <TableBaseRow title="Date">
            {{ date }}
          </TableBaseRow>
        </TableBase>
      </EventDetailSection>
    </div>
  </EventDetailLayout>
</template>

<style lang="scss" scoped>
@use '../sms-tokens' as sms;

.sms-page {
  @include sms.tokens;
}

.sms-page__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.sms-page__title {
  color: var(--sms-strong);
  font-size: 20px;
  font-weight: 600;
  line-height: 1.3;
}

.sms-page__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 16px;
  margin-top: 6px;
  font-size: 14px;
}

.sms-page__flow {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  min-width: 0;
  overflow-wrap: anywhere;
}

.sms-page__from {
  font-weight: 500;
}

.sms-page__to {
  color: var(--sms-muted);
}

.sms-page__date {
  color: var(--sms-muted);
  font-family: 'JetBrains Mono Variable', monospace;
  font-size: 12px;
}

.sms-page__columns {
  display: grid;
  grid-template-columns: minmax(0, 1.7fr) minmax(0, 1fr);
  align-items: start;
  gap: 20px;
}

@media (max-width: 1023px) {
  .sms-page__columns {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 767px) {
  .sms-page__title {
    font-size: 17px;
  }
}
</style>
