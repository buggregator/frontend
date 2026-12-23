<script lang="ts" setup>
import { useElementSize, useLocalStorage } from '@vueuse/core'
import moment from 'moment'
import { storeToRefs } from 'pinia'
import { computed, ref, watch } from 'vue'
import { useSettingsStore } from '@/shared/stores'
import { IconSvg, SegmentedControl } from '@/shared/ui'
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
  // A narrow page: the phones are a strip to swipe.
  isStrip: boolean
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

const GAP = 20
const WIDE_GAP = 32
const root = ref<HTMLElement | null>(null)
const { width: pageWidth } = useElementSize(root, { width: 1040, height: 0 })
const phoneWidth = computed(() => {
  const width = props.isStrip
    ? Math.min(300, pageWidth.value - 40)
    : Math.min(336, (pageWidth.value - 2 * GAP) / 3)
  return Math.max(160, Math.floor(width))
})

// The phones and their switches are one group at the left of a wide page.
const gap = computed(() => Math.min(WIDE_GAP, Math.max(GAP, (pageWidth.value - 3 * phoneWidth.value) / 2)))
const group = computed(() =>
  props.isStrip ? undefined : { '--phones-gap': `${gap.value}px`, maxWidth: `${3 * phoneWidth.value + 2 * gap.value}px` }
)
// The switch does not fit beside its title over a small phone.
const isTight = computed(() => !props.isStrip && phoneWidth.value < 265)

const title = computed(() => {
  const [phone, ...others] = recipients(props.to)
  if (!phone) return 'On the phone'
  return `On the phone of ${phone}${others.length ? `, the first of ${others.length + 1} recipients` : ''}`
})

const clock = computed(() => (props.message.date ? moment(props.message.date).format('HH:mm') : ''))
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
  <section
    ref="root"
    class="sms-phones"
    :class="{ 'sms-phones--strip': isStrip, 'sms-phones--tight': isTight }"
    aria-labelledby="sms-phones-title"
  >
    <div
      class="sms-phones__controls"
      :style="group"
    >
      <h2
        id="sms-phones-title"
        class="sms-phones__title"
      >
        {{ title }}
      </h2>
      <SegmentedControl
        v-model="os"
        :options="PHONE_OPTIONS"
        label="Phone"
        size="sm"
        test-prefix="sms-phone-"
      />
      <button
        type="button"
        class="sms-phones__theme"
        :aria-label="`Show the phone in ${otherTheme}`"
        :title="`Phone in ${otherTheme}`"
        data-test="sms-phone-theme"
        @click="theme = otherTheme"
      >
        <IconSvg
          :name="theme === 'dark' ? 'sun' : 'moon'"
          size="sm"
        />
      </button>
    </div>

    <div
      class="sms-phones__row"
      :style="group"
    >
      <section
        class="sms-phones__place"
        :style="{ width: `${phoneWidth}px` }"
      >
        <div class="sms-phones__head">
          <h3>Notification</h3>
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
          <h3>List of messages</h3>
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
          <h3>Open message</h3>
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
  </section>
</template>

<style lang="scss" scoped>
@use '../sms-tokens' as sms;

.sms-phones {
  @include sms.tokens;

  min-width: 0;
}

.sms-phones__controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin-bottom: 16px;
}

.sms-phones__title {
  flex: 1 1 auto;
  min-width: 0;
  color: var(--sms-strong);
  font-size: 15px;
  font-weight: 600;
  overflow-wrap: anywhere;
}

.sms-phones__theme {
  display: grid;
  flex: none;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: 4px;
  background: var(--sms-soft);
  color: var(--sms-text);

  &:hover {
    background: var(--sms-soft-hover);
  }

  &:focus-visible {
    outline: 2px solid var(--sms-accent);
    outline-offset: 1px;
  }
}

.sms-phones__row {
  display: flex;
  gap: var(--phones-gap);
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
  min-height: 30px;

  h3 {
    color: var(--sms-strong);
    font-size: 14px;
    font-weight: 600;
  }
}

.sms-phones--tight .sms-phones__head {
  flex-direction: column;
  align-items: flex-start;
  justify-content: flex-start;
  min-height: 60px;
}

.sms-phones--strip {
  .sms-phones__title {
    flex-basis: 100%;
  }

  .sms-phones__theme {
    width: 44px;
    height: 44px;
  }

  // To the edges of the screen: 20 px is the padding of the page.
  .sms-phones__row {
    justify-content: flex-start;
    gap: 16px;
    margin: 0 -20px;
    padding: 2px 20px 8px;
    overflow-x: auto;
    scroll-snap-type: x mandatory;
    scrollbar-width: none;
  }

  .sms-phones__place {
    scroll-snap-align: center;
  }

  .sms-phones__head {
    min-height: 44px;
  }
}
</style>
