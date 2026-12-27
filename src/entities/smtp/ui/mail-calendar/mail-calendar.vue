<script lang="ts" setup>
import { useElementSize, useLocalStorage } from '@vueuse/core'
import { storeToRefs } from 'pinia'
import { computed, ref, watch } from 'vue'
import { useSettingsStore } from '@/shared/stores'
import {
  AppButton,
  CodeSnippet,
  SectionCard,
  SegmentedControl,
  type SegmentedOption
} from '@/shared/ui'
import {
  calendarCaption,
  calendarPlace,
  eventLook,
  inviteReceiver,
  monthTitle,
  type CalendarView
} from '../../lib/mail-calendar'
import { PART_VIEWS, type PartView } from '../../lib/part-views'
import { formatInviteWhen } from '../../lib/smtp-parts'
import type { SMTPCalendar, SMTPUser } from '../../types'
import CalendarDetail from './calendar-detail.vue'
import CalendarHours from './calendar-hours.vue'
import CalendarMonth from './calendar-month.vue'

// The invite as its receiver sees it in a calendar (design #13593, B).
type Props = {
  calendar: SMTPCalendar
  to?: SMTPUser[]
  // The iCalendar text; none when the invite came as an attached file.
  source?: string
  isCut?: boolean
}

const props = defineProps<Props>()

const receiver = computed(() => inviteReceiver(props.calendar, props.to))
const place = computed(() => calendarPlace(props.calendar))
const look = computed(() => eventLook(props.calendar, receiver.value))
const caption = computed(() => calendarCaption(props.calendar, place.value, receiver.value))
const title = computed(() =>
  receiver.value ? `In the calendar of ${receiver.value.name}` : 'In a calendar'
)
const name = computed(() => props.calendar.summary || '(no title)')
const drawing = computed(() =>
  [name.value, formatInviteWhen(props.calendar), 'in a calendar'].filter(Boolean).join(', ')
)

const shown = ref<PartView>('preview')
const isPreview = computed(() => shown.value === 'preview' || !props.source)

// The calendar follows the theme of the app until its own button is pressed.
const { themeType } = storeToRefs(useSettingsStore())
const theme = ref<'light' | 'dark'>('light')
watch(themeType, (value) => (theme.value = value === 'dark' ? 'dark' : 'light'), {
  immediate: true
})
const otherTheme = computed(() => (theme.value === 'dark' ? 'light' : 'dark'))

// Seven days need room for their words.
const LEAST_WEEK = 588
const root = ref<HTMLElement | null>(null)
const { width } = useElementSize(root, { width: 800, height: 0 })
const isNarrow = computed(() => width.value > 0 && width.value < LEAST_WEEK)

const VIEWS: SegmentedOption<CalendarView>[] = [
  { value: 'day', label: 'Day' },
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' }
]
const views = computed(() => VIEWS.filter((v) => !isNarrow.value || v.value !== 'week'))
// The choice stays while the person goes from one mail to another.
const stored = useLocalStorage<CalendarView>('smtp-calendar-view', 'week')
const view = computed({
  get: () =>
    views.value.some((v) => v.value === stored.value)
      ? stored.value
      : isNarrow.value
        ? 'day'
        : 'week',
  set: (value) => (stored.value = value)
})
</script>

<template>
  <SectionCard
    flush
    :title="title"
  >
    <template #actions>
      <template v-if="isPreview && place">
        <SegmentedControl
          v-model="view"
          :options="views"
          label="Calendar view"
          size="sm"
          test-prefix="mail-calendar-"
        />
        <AppButton
          v-if="!isNarrow"
          :icon="theme === 'dark' ? 'sun' : 'moon'"
          icon-only
          :label="`Show the calendar in ${otherTheme}`"
          data-test="mail-calendar-theme"
          @click="theme = otherTheme"
        />
      </template>
      <SegmentedControl
        v-if="source"
        v-model="shown"
        :options="PART_VIEWS"
        label="Calendar part"
        size="sm"
        test-prefix="mail-calendar-"
      />
    </template>

    <CodeSnippet
      v-if="!isPreview && source"
      language="plaintext"
      :code="source"
      wrap
    />

    <div
      v-else
      class="mail-calendar"
    >
      <div
        ref="root"
        class="mail-cal"
        :class="`mail-cal--${theme}`"
        role="group"
        :aria-label="drawing"
        data-test="mail-calendar"
      >
        <template v-if="place">
          <div class="mail-cal__head">
            <span class="mail-cal__month">{{ monthTitle(place.day) }}</span>
            <span class="mail-cal__zone">{{ place.zone }}</span>
          </div>
          <CalendarMonth
            v-if="view === 'month'"
            :place="place"
            :look="look"
            :title="name"
          />
          <CalendarHours
            v-else
            :is-day="view === 'day'"
            :place="place"
            :look="look"
            :title="name"
            :where="calendar.location"
          >
            <template
              v-if="view === 'week'"
              #default
            >
              <CalendarDetail
                :calendar="calendar"
                :look="look"
              />
            </template>
          </CalendarHours>
        </template>
        <CalendarDetail
          v-if="!place || view !== 'week'"
          class="mail-cal__sheet"
          :calendar="calendar"
          :look="look"
        />
      </div>
      <p
        class="mail-calendar__caption"
        data-test="mail-calendar-caption"
      >
        {{ caption }}
      </p>
    </div>
    <p
      v-if="isCut"
      class="mail-calendar__cut"
      data-test="part-truncated"
    >
      Cut at 1 MB, the whole message is in Raw
    </p>
  </SectionCard>
</template>

<style lang="scss" scoped>
@use './calendar-tokens' as calendar;

.mail-calendar {
  padding: 16px;
  background: var(--page);
}

.mail-cal {
  @include calendar.tokens;

  container: mail-cal / inline-size;
  overflow: hidden;
  border-radius: 10px;
  background: var(--c-bg);
  box-shadow: 0 0 0 1px var(--c-line);
  color: var(--c-text);
  font-size: 13px;
  font-variant-numeric: tabular-nums;
  line-height: 1.4;
}

.mail-cal__head {
  display: flex;
  align-items: baseline;
  gap: 10px;
  padding: 13px 16px 9px;
}

.mail-cal__month {
  flex: none;
  font-size: 19px;
  font-weight: 650;
  letter-spacing: -0.015em;
}

.mail-cal__zone {
  min-width: 0;
  overflow-wrap: anywhere;
  margin-left: auto;
  color: var(--c-2);
  font-size: 12px;
  text-align: right;
}

.mail-cal__sheet:not(:first-child) {
  border-top: 1px solid var(--c-line);
}

.mail-calendar__caption {
  margin-top: 10px;
  color: var(--text-2);
  font-size: 12.5px;
  line-height: 18px;
  overflow-wrap: anywhere;
}

.mail-calendar__cut {
  padding: 8px 16px;
  color: var(--warn);
  font-size: 12.5px;
}
</style>
