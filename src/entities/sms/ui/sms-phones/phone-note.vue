<script lang="ts" setup>
import { computed } from 'vue'
import { IconSvg } from '@/shared/ui'
import {
  PHONES,
  lockedText,
  senderName,
  type NotificationState,
  type PhoneOs
} from '../../lib/phone'
import type { SmsFacts } from '../../lib/sms-facts'
import PhoneAvatar from './phone-avatar.vue'
import PhoneText from './phone-text.vue'

// One notification, as it lies on the lock screen or in the shade.
type Props = {
  os: PhoneOs
  state: NotificationState
  from: string
  message: string
  facts: SmsFacts
}

const props = defineProps<Props>()

const hidden = computed(() =>
  props.state === 'locked' ? lockedText(props.os, !!props.facts.code) : null
)
const isFull = computed(() => props.state === 'full')
const lines = computed(() => PHONES[props.os].lines[isFull.value ? 'full' : 'short'])
</script>

<template>
  <div
    class="phone-note"
    :class="`phone-note--${os}`"
    :data-test="`phone-note-${state}`"
  >
    <PhoneAvatar :from="from" />
    <div class="phone-note__main">
      <div class="phone-note__head">
        <span class="phone-note__from">{{ senderName(from) }}</span>
        <span class="phone-note__time">now</span>
      </div>
      <span
        v-if="hidden"
        class="phone-note__text"
      >{{ hidden }}</span>
      <PhoneText
        v-else
        class="phone-note__text"
        :text="message"
        :lines="lines"
      />
      <div
        v-if="os === 'android' && isFull"
        class="phone-note__actions"
      >
        <span v-if="facts.sender === 'number'">Reply</span>
        <span>Mark as read</span>
        <span v-if="facts.code">Copy {{ facts.code.value }}</span>
      </div>
    </div>
    <span
      v-if="os === 'android' && !hidden"
      class="phone-note__arrow"
    >
      <IconSvg
        :name="isFull ? 'chevron-up' : 'chevron-down'"
        size="sm"
      />
    </span>
  </div>
</template>

<style lang="scss" scoped>
.phone-note {
  display: flex;
  gap: 11px;
  width: 100%;
  padding: 13px 14px;
  border-radius: 24px;
  background: var(--p-note);
  color: var(--p-note-text);
  font-size: 15.5px;
  line-height: 1.32;
}

.phone-note--android {
  font-size: 14.5px;
  line-height: 1.4;
}

.phone-note__main {
  flex: 1;
  min-width: 0;
}

.phone-note__head {
  display: flex;
  align-items: baseline;
  gap: 8px;
}

.phone-note__from {
  flex: 1;
  overflow: hidden;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;

  .phone-note--android & {
    flex: 0 1 auto;
  }
}

.phone-note__time {
  color: var(--p-note-second);
  font-size: 13px;
}

.phone-note--android .phone-note__text {
  color: var(--p-note-second);
}

.phone-note__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 18px;
  margin-top: 10px;
  color: var(--p-link);
  font-size: 14px;
  font-weight: 600;
}

.phone-note__arrow {
  display: grid;
  flex: none;
  place-items: center;
  width: 26px;
  height: 22px;
  border-radius: 11px;
  background: var(--p-field);
  color: var(--p-text);
}
</style>
