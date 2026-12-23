<script lang="ts" setup>
import { computed } from 'vue'
import { IconSvg } from '@/shared/ui'
import { senderName, type PhoneMessage, type PhoneOs } from '../../lib/phone'
import { conversations, rowTime } from '../../lib/phone-history'
import PhoneRow from './phone-row.vue'

type Props = {
  os: PhoneOs
  message: PhoneMessage
  earlier: PhoneMessage[]
}

const props = defineProps<Props>()

// As many as the screen holds.
const MAX_ROWS = 6

const rows = computed(() => conversations(props.message, props.earlier).slice(0, MAX_ROWS))
const timeOf = (row: PhoneMessage) => rowTime(row.date, props.message.date)
</script>

<template>
  <div
    class="phone-list"
    :class="`phone-list--${os}`"
  >
    <div class="phone-list__title">
      Messages
    </div>
    <div
      class="phone-list__search"
      aria-hidden="true"
    >
      <IconSvg
        name="search"
        size="md"
      />Search
    </div>
    <template
      v-for="row in rows"
      :key="row.id"
    >
      <PhoneRow
        v-if="row.id === message.id"
        :os="os"
        :from="row.from"
        :message="row.message"
        :time="timeOf(row)"
        is-current
      />
      <RouterLink
        v-else
        :to="`/sms/${row.id}`"
        class="phone-list__link"
        :aria-label="`Open the SMS from ${senderName(row.from)}, ${timeOf(row)}`"
        data-test="phone-list-link"
      >
        <PhoneRow
          :os="os"
          :from="row.from"
          :message="row.message"
          :time="timeOf(row)"
        />
      </RouterLink>
    </template>
  </div>
</template>

<style lang="scss" scoped>
.phone-list {
  flex: 1;
  min-height: 0;
  overflow: hidden;
}

.phone-list__title {
  padding: 6px 18px 8px;
  font-size: 32px;
  font-weight: 700;
  letter-spacing: -0.01em;
  line-height: 1.45;

  .phone-list--android & {
    padding: 10px 20px 12px;
    font-size: 24px;
    font-weight: 500;
    letter-spacing: 0;
  }
}

.phone-list__search {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 38px;
  margin: 0 16px 8px;
  padding: 0 13px;
  border-radius: 19px;
  background: var(--p-field);
  color: var(--p-second);
  font-size: 16px;
}

.phone-list__link {
  display: block;

  &:hover {
    background: var(--p-field);
  }

  &:focus-visible {
    border-radius: 12px;
    outline: 3px solid var(--p-link);
    outline-offset: -3px;
  }
}
</style>
