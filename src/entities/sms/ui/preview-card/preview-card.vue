<script lang="ts" setup>
import moment from 'moment'
import { computed } from 'vue'
import { previewText } from '@/shared/lib/formats'
import type { NormalizedEvent } from '@/shared/types'
import { IconSvg, PreviewCard } from '@/shared/ui'
import { senderName } from '../../lib/phone'
import { plural } from '../../lib/sms-fact-rows'
import { missingFieldName, savesParts, smsFacts } from '../../lib/sms-facts'
import type { SmsPayload } from '../../types'
import { SmsGatewayBadge } from '../sms-gateway-badge'
import PhoneAvatar from '../sms-phones/phone-avatar.vue'

type Props = {
  event: NormalizedEvent<SmsPayload>
}

const props = defineProps<Props>()

const payload = computed(() => props.event.payload)
const eventLink = computed(() => `/sms/${props.event.id}`)
const textPreview = computed(() => previewText(payload.value.message, 160))
const time = computed(() => (props.event.date ? moment(props.event.date).format('HH:mm') : ''))

type Label = { text: string; look?: 'error' | 'warn' | 'code' }

const labels = computed<Label[]>(() => {
  const facts = smsFacts(payload.value)
  const { count, code, links, unfilled } = facts
  const missing = payload.value.warnings ?? []
  const list: (Label | false)[] = [
    missing.length > 0 && {
      text: `Missing: ${missing.map(missingFieldName).join(', ')}`,
      look: 'error'
    },
    unfilled.length > 0 && { text: `Not filled: ${unfilled.join(', ')}`, look: 'error' },
    !!code && { text: code.value, look: 'code' },
    count.parts > 0 && {
      text: `${plural(count.parts, 'part')}${count.unicode ? ', Unicode' : ''}`,
      look: savesParts(facts) ? 'warn' : undefined
    },
    links.length > 0 && { text: plural(links.length, 'link') }
  ]
  return list.filter((label) => label !== false)
})
</script>

<template>
  <PreviewCard :event="event">
    <RouterLink
      :to="eventLink"
      class="sms-body"
    >
      <span class="sms-body__note">
        <PhoneAvatar
          class="sms-body__avatar"
          :from="payload.from ?? ''"
        />
        <span class="sms-body__main">
          <span class="sms-body__head">
            <span class="sms-body__from">{{ senderName(payload.from ?? '') }}</span>
            <span class="sms-body__time">{{ time }}</span>
          </span>
          <span class="sms-body__text">{{ textPreview || 'No text' }}</span>
        </span>
      </span>

      <span class="sms-body__side">
        <span class="sms-body__to">
          <SmsGatewayBadge :gateway="payload.gateway" />
          to {{ payload.to || 'no recipient' }}
        </span>
        <span class="sms-body__labels">
          <span
            v-for="label in labels"
            :key="label.text"
            class="sms-body__label"
            :class="label.look && `sms-body__label--${label.look}`"
          >
            <IconSvg
              v-if="label.look === 'error' || label.look === 'warn'"
              name="alert"
              size="xs"
            />{{ label.text }}
          </span>
        </span>
      </span>
    </RouterLink>
  </PreviewCard>
</template>

<style lang="scss" scoped>
@use '../sms-tokens' as sms;

// The SMS as a notification, its facts beside it.
.sms-body {
  @include sms.tokens;

  --avatar: 36px;
  --p-avatar: #64748b;
  --p-avatar-text: #fff;

  display: grid;
  grid-template-columns: minmax(0, 440px) minmax(0, 1fr);
  align-items: center;
  gap: 8px 20px;
  border-radius: 18px;
  color: var(--sms-text);

  &:focus-visible {
    outline: 2px solid var(--sms-accent);
    outline-offset: 2px;
  }
}

.sms-body__note {
  display: flex;
  gap: 11px;
  padding: 11px 13px;
  border-radius: 18px;
  background: var(--sms-soft);
  font-size: 14px;
  line-height: 1.38;

  .sms-body:hover & {
    background: var(--sms-soft-hover);
  }
}

.sms-body__main {
  flex: 1;
  min-width: 0;
}

.sms-body__head {
  display: flex;
  align-items: baseline;
  gap: 8px;
}

.sms-body__from {
  flex: 1;
  overflow: hidden;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.sms-body__time {
  font-size: 12px;
}

.sms-body__text {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
  overflow-wrap: anywhere;
}

.sms-body__side {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.sms-body__to {
  color: var(--sms-muted);
  font-family: 'JetBrains Mono Variable', monospace;
  font-size: 12px;
  overflow-wrap: anywhere;
}

.sms-body__labels {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.sms-body__label {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 1px 7px;
  border-radius: 4px;
  background: var(--sms-soft);
  font-size: 12px;
  line-height: 18px;
  overflow-wrap: anywhere;
}

.sms-body__label--error {
  background: var(--sms-err-bg);
  box-shadow: inset 0 0 0 1px var(--sms-err-line);
  color: var(--sms-err);
}

.sms-body__label--warn {
  background: var(--sms-warn-bg);
  box-shadow: inset 0 0 0 1px var(--sms-warn-line);
  color: var(--sms-warn);
}

.sms-body__label--code {
  background: var(--sms-accent-bg);
  color: var(--sms-accent-text);
  font-family: 'JetBrains Mono Variable', monospace;
  font-weight: 600;
}

@media (max-width: 767px) {
  .sms-body {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
