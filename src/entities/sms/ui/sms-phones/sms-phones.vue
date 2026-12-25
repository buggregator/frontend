<script lang="ts" setup>
import { useElementSize, useLocalStorage } from '@vueuse/core'
import { storeToRefs } from 'pinia'
import { computed, ref, watch } from 'vue'
import { formatDate } from '@/shared/lib/formats/date-time'
import { useSettingsStore } from '@/shared/stores'
import { AppButton, SectionCard, SegmentedControl } from '@/shared/ui'
import {
  NOTIFICATION_OPTIONS,
  PHONES,
  PHONE_OPTIONS,
  recipients,
  type NotificationState,
  type PhoneMessage,
  type PhoneOs,
  type PhoneTheme
} from '../../lib/phone'
import { cutCaption, notificationCaption, threadCaption } from '../../lib/phone-captions'
import { threadBefore } from '../../lib/phone-history'
import type { SmsFacts } from '../../lib/sms-facts'
import type { TextCuts } from '../../lib/text-cut'
import type { PhoneHistory } from '../../lib/use-phone-history'
import PhoneCaption from './phone-caption.vue'
import PhoneFrame from './phone-frame.vue'
import PhoneListScreen from './phone-list-screen.vue'
import PhoneNotificationScreen from './phone-notification-screen.vue'
import PhoneThreadScreen from './phone-thread-screen.vue'

type Props = {
  message: PhoneMessage
  to: string
  facts: SmsFacts
  cuts: TextCuts
  history: PhoneHistory
}

const props = defineProps<Props>()

// The choice stays while the person goes from one SMS to another.
const storedOs = useLocalStorage<PhoneOs>('sms-phone-os', 'ios')
const os = computed({
  get: () => (storedOs.value in PHONES ? storedOs.value : 'ios'),
  set: (value) => (storedOs.value = value)
})
const storedState = useLocalStorage<NotificationState>('sms-notification-state', 'short')
const state = computed({
  get: () =>
    NOTIFICATION_OPTIONS.some((o) => o.value === storedState.value) ? storedState.value : 'short',
  set: (value) => (storedState.value = value)
})

// The phone follows the theme of the app until its own button is pressed.
const { themeType } = storeToRefs(useSettingsStore())
const theme = ref<PhoneTheme>('light')
watch(themeType, (value) => (theme.value = value === 'dark' ? 'dark' : 'light'), {
  immediate: true
})
const otherTheme = computed<PhoneTheme>(() => (theme.value === 'dark' ? 'light' : 'dark'))

const GAP = 18
const root = ref<HTMLElement | null>(null)
const { width: paneWidth } = useElementSize(root, { width: 1040, height: 0 })
// A narrow pane: the phones are a strip to swipe.
const isStrip = computed(() => paneWidth.value < 720)
const phoneWidth = computed(() => {
  const width = isStrip.value
    ? Math.min(270, paneWidth.value - 40)
    : Math.min(336, (paneWidth.value - 2 * GAP) / 3)
  return Math.max(160, Math.floor(width))
})

const title = computed(() => {
  const [phone, ...others] = recipients(props.to)
  return others.length
    ? `On the phone of ${phone}, the first of ${others.length + 1} recipients`
    : 'On the phone'
})

const clock = computed(() => (props.message.date ? formatDate(props.message.date, 'HH:mm') : ''))
const frame = computed(() => ({
  os: os.value,
  theme: theme.value,
  width: phoneWidth.value,
  clock: clock.value
}))
const before = computed(() => threadBefore(props.message, props.history.earlier))

const captions = computed(() => {
  const { message } = props.message
  const cuts = props.cuts[os.value]
  return {
    note: notificationCaption(message, props.facts, os.value, state.value, cuts),
    list: cutCaption(message, props.facts, cuts.list),
    thread: threadCaption(message, props.history, before.value.length)
  }
})
const nameOf = (place: string) => `${place} on ${PHONES[os.value].name}`
</script>

<template>
  <SectionCard :title="title">
    <template #actions>
      <SegmentedControl
        v-model="os"
        :options="PHONE_OPTIONS"
        label="Phone"
        size="sm"
        test-prefix="sms-phone-"
      />
      <AppButton
        :icon="theme === 'dark' ? 'sun' : 'moon'"
        icon-only
        :label="`Show the phone in ${otherTheme}`"
        data-test="sms-phone-theme"
        @click="theme = otherTheme"
      />
    </template>

    <div
      ref="root"
      class="sms-phones"
      :class="{ 'sms-phones--strip': isStrip }"
    >
      <section
        class="sms-phones__place"
        :style="{ width: `${phoneWidth}px` }"
      >
        <div class="sms-phones__head">
          <h4>Notification</h4>
          <SegmentedControl
            v-model="state"
            :options="NOTIFICATION_OPTIONS"
            label="Notification state"
            size="sm"
            test-prefix="sms-notification-"
          />
        </div>
        <PhoneFrame
          v-bind="frame"
          is-wall
          role="img"
          :aria-label="nameOf('Notification')"
          data-test="sms-notification"
        >
          <PhoneNotificationScreen
            :os="os"
            :state="state"
            :message="message"
            :facts="facts"
          />
        </PhoneFrame>
        <PhoneCaption
          :lines="captions.note"
          aria-live="polite"
          data-test="sms-notification-caption"
        />
      </section>

      <section
        class="sms-phones__place"
        :style="{ width: `${phoneWidth}px` }"
      >
        <div class="sms-phones__head">
          <h4>In the list</h4>
        </div>
        <PhoneFrame
          v-bind="frame"
          role="group"
          :aria-label="nameOf('List of messages')"
          data-test="sms-list"
        >
          <PhoneListScreen
            :os="os"
            :message="message"
            :earlier="history.earlier"
          />
        </PhoneFrame>
        <PhoneCaption :lines="captions.list" />
      </section>

      <section
        class="sms-phones__place"
        :style="{ width: `${phoneWidth}px` }"
      >
        <div class="sms-phones__head">
          <h4>Opened</h4>
        </div>
        <PhoneFrame
          v-bind="frame"
          role="group"
          :aria-label="nameOf('Open message')"
          data-test="sms-thread"
        >
          <PhoneThreadScreen
            :os="os"
            :message="message"
            :before="before"
            :facts="facts"
          />
        </PhoneFrame>
        <PhoneCaption
          :lines="captions.thread"
          data-test="sms-thread-caption"
        />
      </section>
    </div>
  </SectionCard>
</template>

<style lang="scss" scoped>
.sms-phones {
  display: flex;
  gap: 18px;
}

.sms-phones__place {
  display: flex;
  flex: none;
  flex-direction: column;
  gap: 8px;
}

.sms-phones__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-height: 32px;

  h4 {
    font-size: 13px;
    font-weight: 600;
  }
}

.sms-phones--strip {
  // To the edges of the card: 14 px is its padding.
  margin: 0 -14px;
  padding: 0 14px 8px;
  overflow-x: auto;
  scroll-snap-type: x mandatory;
  scroll-padding: 14px;

  .sms-phones__place {
    scroll-snap-align: start;
  }
}
</style>
