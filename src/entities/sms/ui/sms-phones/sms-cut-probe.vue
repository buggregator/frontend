<script lang="ts" setup>
import { nextTick, onMounted, ref, watch } from 'vue'
import { PHONES, type NotificationState, type PhoneOs } from '../../lib/phone'
import type { SmsFacts } from '../../lib/sms-facts'
import { visibleLength, type CutPlace, type TextCuts } from '../../lib/text-cut'
import PhoneNote from './phone-note.vue'
import PhoneRow from './phone-row.vue'

// Draws the notifications and the list row of both phones off screen, at
// their natural width, and reports how many characters each of them shows.
type Props = {
  from: string
  message: string
  time: string
  facts: SmsFacts
}

const props = defineProps<Props>()
const emit = defineEmits<{ measured: [cuts: TextCuts] }>()

const SYSTEMS = Object.keys(PHONES) as PhoneOs[]
const NOTES: Exclude<NotificationState, 'locked'>[] = ['short', 'full']

const root = ref<HTMLElement | null>(null)

const cutIn = (os: PhoneOs, place: CutPlace) => {
  const text = root.value?.querySelector(`[data-cut="${os}-${place}"] .phone-text`)
  return (text && visibleLength(text)) ?? undefined
}
const measure = () => {
  if (!root.value) return
  const places: CutPlace[] = ['short', 'full', 'list']
  const cutsOf = (os: PhoneOs) =>
    Object.fromEntries(places.map((place) => [place, cutIn(os, place)]))
  emit('measured', { ios: cutsOf('ios'), android: cutsOf('android') })
}

onMounted(async () => {
  measure()
  // The letters get their real widths with the font.
  await document.fonts?.ready
  measure()
})
watch(
  () => [props.from, props.message, props.time],
  () => nextTick(measure)
)
</script>

<template>
  <div
    v-if="message"
    ref="root"
    class="cut-probe"
    aria-hidden="true"
  >
    <template
      v-for="os in SYSTEMS"
      :key="os"
    >
      <div
        v-for="state in NOTES"
        :key="state"
        :data-cut="`${os}-${state}`"
        :style="{ width: `${PHONES[os].notificationWidth}px` }"
      >
        <PhoneNote
          :os="os"
          :state="state"
          :from="from"
          :message="message"
          :facts="facts"
        />
      </div>
      <div
        :data-cut="`${os}-list`"
        :style="{ width: `${PHONES[os].listWidth}px` }"
      >
        <PhoneRow
          :os="os"
          :from="from"
          :message="message"
          :time="time"
          is-current
        />
      </div>
    </template>
  </div>
</template>

<style lang="scss" scoped>
// No size of its own, so it never makes the page scroll.
.cut-probe {
  position: absolute;
  width: 0;
  height: 0;
  overflow: hidden;
  font-family: 'DM Sans Variable', sans-serif;
  visibility: hidden;
}
</style>
