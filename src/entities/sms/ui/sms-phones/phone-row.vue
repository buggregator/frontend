<script lang="ts" setup>
import { PHONES, senderName, type PhoneOs } from '../../lib/phone'
import PhoneAvatar from './phone-avatar.vue'
import PhoneText from './phone-text.vue'

// One conversation in the list of messages.
type Props = {
  os: PhoneOs
  from: string
  message: string
  time: string
  // The SMS of the page: just came, not read yet.
  isCurrent?: boolean
}

defineProps<Props>()
</script>

<template>
  <div
    class="phone-row"
    :class="[`phone-row--${os}`, { 'phone-row--current': isCurrent }]"
  >
    <span
      v-if="os === 'ios'"
      class="phone-row__unread"
    />
    <PhoneAvatar
      :from="from"
      class="phone-row__avatar"
    />
    <div class="phone-row__main">
      <div class="phone-row__head">
        <span class="phone-row__from">{{ senderName(from) }}</span>
        <span class="phone-row__time">{{ time }}</span>
      </div>
      <PhoneText
        class="phone-row__text"
        :text="message || 'No text'"
        :lines="PHONES[os].lines.list"
      />
    </div>
  </div>
</template>

<style lang="scss" scoped>
.phone-row {
  display: flex;
  gap: 12px;
  padding: 0 14px 0 8px;
  color: var(--p-text);
  font-size: 15px;
  line-height: 1.33;
}

.phone-row--current {
  background: var(--p-field);
}

.phone-row__unread {
  flex: none;
  align-self: center;
  width: 10px;
  height: 10px;
  border-radius: 50%;

  .phone-row--current & {
    background: var(--p-link);
  }
}

.phone-row__avatar {
  --avatar: 46px;

  align-self: center;
}

.phone-row__main {
  flex: 1;
  min-width: 0;
  padding: 10px 0;
  border-bottom: 1px solid var(--p-line);
}

.phone-row__head {
  display: flex;
  align-items: baseline;
  gap: 6px;
}

.phone-row__from {
  flex: 1;
  overflow: hidden;
  font-size: 16.5px;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.phone-row__time {
  color: var(--p-second);
  font-size: 14px;
  white-space: nowrap;
}

.phone-row__text {
  min-height: 40px;
  color: var(--p-second);
}

.phone-row--android {
  gap: 14px;
  margin: 0 8px;
  padding: 0 12px;
  border-radius: 20px;

  .phone-row__main {
    padding: 12px 0;
    border: 0;
  }

  .phone-row__from {
    font-weight: 500;
  }

  .phone-row__text {
    min-height: 0;
  }

  &.phone-row--current .phone-row__from,
  &.phone-row--current .phone-row__text {
    color: var(--p-text);
    font-weight: 700;
  }
}
</style>
