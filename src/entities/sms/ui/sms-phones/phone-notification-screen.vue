<script lang="ts" setup>
import { computed } from 'vue'
import { formatDate } from '@/shared/lib/formats/date-time'
import { IconSvg } from '@/shared/ui'
import type { NotificationState, PhoneMessage, PhoneOs } from '../../lib/phone'
import type { SmsFacts } from '../../lib/sms-facts'
import PhoneEmpty from './phone-empty.vue'
import PhoneNote from './phone-note.vue'

// iPhone: the lock screen. Android: the shade pulled down.
type Props = {
  os: PhoneOs
  state: NotificationState
  message: PhoneMessage
  facts: SmsFacts
}

const props = defineProps<Props>()

const format = (pattern: string) =>
  props.message.date ? formatDate(props.message.date, pattern) : ''
const clock = computed(() => format('HH:mm'))
const day = computed(() => format(props.os === 'ios' ? 'dddd D MMMM' : 'ddd, D MMM'))

const TILES = [
  { icon: 'wifi', name: 'Internet', on: true },
  { icon: 'bluetooth', name: 'Bluetooth', on: true },
  { icon: 'bell', name: 'Silent', on: false },
  { icon: 'flashlight', name: 'Torch', on: false }
]
</script>

<template>
  <div :class="os === 'ios' ? 'lock-screen' : 'shade'">
    <template v-if="os === 'ios'">
      <div class="lock-screen__day">
        {{ day }}
      </div>
      <div class="lock-screen__clock">
        {{ clock }}
      </div>
    </template>
    <template v-else>
      <div class="shade__clock">
        {{ clock }} <span class="shade__day">{{ day }}</span>
      </div>
      <div class="shade__tiles">
        <span
          v-for="tile in TILES"
          :key="tile.name"
          class="shade__tile"
          :class="{ 'shade__tile--on': tile.on }"
        >
          <IconSvg
            :name="tile.icon"
            size="md"
          />{{ tile.name }}
        </span>
      </div>
    </template>

    <div :class="{ 'lock-screen__notes': os === 'ios' }">
      <PhoneNote
        v-if="message.message"
        :os="os"
        :state="state"
        :from="message.from"
        :message="message.message"
        :facts="facts"
      />
      <PhoneEmpty v-else />
    </div>
  </div>
</template>

<style lang="scss" scoped>
.lock-screen {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  color: #fff;
  text-align: center;
}

.lock-screen__day {
  margin-top: 18px;
  font-size: 20px;
  font-weight: 500;
}

.lock-screen__clock {
  font-size: 92px;
  font-weight: 600;
  letter-spacing: -0.02em;
  line-height: 1;
}

.lock-screen__notes {
  margin-top: auto;
  padding: 0 10px 50px;
  text-align: left;
}

.shade {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 8px;
  min-height: 0;
  padding: 6px 12px 40px;
}

.shade__clock {
  display: flex;
  align-items: baseline;
  gap: 10px;
  padding: 4px 8px 2px;
  font-size: 30px;
  font-weight: 500;
  line-height: 1.45;
}

.shade__day {
  color: var(--p-second);
  font-size: 15px;
}

.shade__tiles {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  margin-bottom: 8px;
}

.shade__tile {
  display: flex;
  align-items: center;
  gap: 10px;
  height: 58px;
  padding: 0 16px;
  border-radius: 22px;
  background: var(--p-field);
  font-size: 14.5px;
  font-weight: 500;
}

.shade__tile--on {
  background: var(--p-avatar);
  color: var(--p-avatar-text);
}
</style>
