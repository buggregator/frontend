<script lang="ts" setup>
import { computed } from 'vue'
import { IconSvg, type IconName } from '@/shared/ui'
import type { EventLook } from '../../lib/mail-calendar'
import {
  attendeeStatusLabel,
  formatInviteWhen,
  inviteState,
  personLabel,
  repeatLabel
} from '../../lib/smtp-parts'
import type { SMTPCalendar } from '../../types'

// The event opened, as a click in a calendar does.
const props = defineProps<{ calendar: SMTPCalendar; look: EventLook }>()

const when = computed(() => formatInviteWhen(props.calendar))
const repeats = computed(() => repeatLabel(props.calendar.rrule))
const guests = computed(() =>
  (props.calendar.attendees ?? []).map((guest) => ({
    name: guest.name || guest.email || '',
    title: personLabel(guest),
    kind: guest.status?.toLowerCase() ?? '',
    answer: attendeeStatusLabel(guest.status)
  }))
)
const ANSWER_ICONS: Record<string, IconName> = {
  accepted: 'check',
  declined: 'times',
  tentative: 'help'
}

// The invite is untrusted mail: only http(s) becomes a link (no javascript:).
const isLink = (value: string) => /^https?:\/\//i.test(value)
const places = computed(() =>
  [
    { id: 'where', icon: 'place' as const, text: props.calendar.location ?? '' },
    { id: 'link', icon: 'link' as const, text: props.calendar.url ?? '' }
  ].filter(({ text }, i, all) => text && (i === 0 || text !== all[0].text))
)
const NAMES = { where: 'Where', link: 'Link' } as Record<string, string>

// A picture of the calendar's own buttons: there is nobody to answer here.
const answers = computed(() =>
  inviteState(props.calendar) === 'invite'
    ? [
        { label: 'Yes', isOn: props.look === 'yes' },
        { label: 'Maybe', isOn: props.look === 'maybe' },
        { label: 'No', isOn: props.look === 'no' }
      ]
    : []
)
</script>

<template>
  <div
    class="cal-detail"
    :class="`cal-detail--${look}`"
    data-test="calendar-detail"
  >
    <h4 class="cal-detail__title">
      <span>{{ calendar.summary || '(no title)' }}</span>
    </h4>

    <dl>
      <div v-if="when">
        <dt>
          <IconSvg
            name="calendar"
            size="sm"
          /><span class="sr-only">When</span>
        </dt>
        <dd data-test="calendar-when">
          {{ when }}
        </dd>
      </div>
      <div v-if="repeats">
        <dt>
          <IconSvg
            name="repeat"
            size="sm"
          /><span class="sr-only">Repeats</span>
        </dt>
        <dd>{{ repeats }}</dd>
      </div>
      <div
        v-for="place in places"
        :key="place.id"
      >
        <dt>
          <IconSvg
            :name="place.icon"
            size="sm"
          /><span class="sr-only">{{ NAMES[place.id] }}</span>
        </dt>
        <dd>
          <a
            v-if="isLink(place.text)"
            :href="place.text"
            target="_blank"
            rel="noopener noreferrer"
          >{{ place.text }}</a>
          <template v-else>
            {{ place.text }}
          </template>
        </dd>
      </div>
      <div v-if="calendar.organizer?.name || calendar.organizer?.email">
        <dt>
          <IconSvg
            name="user"
            size="sm"
          /><span class="sr-only">Organizer</span>
        </dt>
        <dd>
          {{ calendar.organizer.name || calendar.organizer.email }}
          <small v-if="calendar.organizer.name && calendar.organizer.email">{{
            calendar.organizer.email
          }}</small>
        </dd>
      </div>
      <div v-if="guests.length">
        <dt>
          <IconSvg
            name="smtp"
            size="sm"
          /><span class="sr-only">Guests</span>
        </dt>
        <dd
          class="cal-detail__long"
          :tabindex="guests.length > 6 ? 0 : undefined"
        >
          <div
            v-for="(guest, i) in guests"
            :key="i"
            class="cal-detail__guest"
          >
            <span :title="guest.title">{{ guest.name }}</span>
            <span
              v-if="guest.answer"
              class="cal-detail__answer"
              :class="`cal-detail__answer--${guest.kind}`"
            >
              <IconSvg
                v-if="ANSWER_ICONS[guest.kind]"
                :name="ANSWER_ICONS[guest.kind]"
                size="xs"
              />{{ guest.answer }}
            </span>
          </div>
        </dd>
      </div>
      <div v-if="calendar.description">
        <dt>
          <IconSvg
            name="note"
            size="sm"
          /><span class="sr-only">Note</span>
        </dt>
        <dd
          class="cal-detail__long cal-detail__note"
          :tabindex="calendar.description.length > 240 ? 0 : undefined"
        >
          {{ calendar.description }}
        </dd>
      </div>
    </dl>

    <p
      v-if="look === 'off'"
      class="cal-detail__gone"
    >
      Cancelled by the organizer
    </p>
    <div
      v-else-if="answers.length"
      class="cal-detail__go"
      aria-hidden="true"
    >
      <span>Going?</span>
      <b
        v-for="answer in answers"
        :key="answer.label"
        :class="{ 'is-on': answer.isOn }"
      >{{
        answer.label
      }}</b>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.cal-detail {
  padding: 14px 16px;
  color: var(--c-text);
  font-size: 13px;
  line-height: 1.4;

  dl {
    display: grid;
    gap: 7px;
    margin-top: 9px;

    > div {
      display: grid;
      grid-template-columns: 20px minmax(0, 1fr);
    }
  }

  dt {
    color: var(--c-2);
  }

  dd {
    overflow-wrap: anywhere;
  }

  small {
    display: block;
    color: var(--c-2);
    font-size: 12px;
  }

  a {
    color: var(--c-link);
    text-decoration: underline;
    text-underline-offset: 2px;
  }
}

.cal-detail__title {
  display: grid;
  grid-template-columns: 20px minmax(0, 1fr);
  font-size: 16.5px;
  font-weight: 650;
  line-height: 1.3;
  letter-spacing: -0.01em;
  overflow-wrap: anywhere;

  &::before {
    width: 11px;
    height: 11px;
    margin-top: 6px;
    border-radius: 3px;
    background: var(--c-ev);
    content: '';
  }

  .cal-detail--ask &::before,
  .cal-detail--maybe &::before {
    background: none;
    box-shadow: inset 0 0 0 2px var(--c-ink);
  }

  .cal-detail--off &::before,
  .cal-detail--no &::before {
    background: var(--c-off);
  }

  .cal-detail--off & span {
    text-decoration: line-through;
  }
}

.cal-detail__long {
  max-height: 9.1rem;
  overflow-y: auto;

  &:focus-visible {
    outline: 2px solid var(--c-ink);
    outline-offset: 2px;
  }
}

.cal-detail__note {
  white-space: pre-line;
}

.cal-detail__guest {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 0 8px;

  & + & {
    margin-top: 3px;
  }
}

.cal-detail__answer {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--c-2);
}

.cal-detail__answer--accepted {
  color: var(--c-ok);
}

.cal-detail__answer--declined {
  color: var(--c-bad);
}

.cal-detail__answer--tentative {
  color: var(--c-may);
}

.cal-detail__go {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 12px;
  padding-top: 11px;
  border-top: 1px solid var(--c-line);
  color: var(--c-2);

  span {
    margin-right: auto;
  }

  b {
    padding: 4px 11px;
    border-radius: 6px;
    box-shadow: inset 0 0 0 1px var(--c-line);
    color: var(--c-text);
    font-weight: 500;
  }

  .is-on {
    background: var(--c-ev);
    box-shadow: none;
    color: var(--c-on);
  }
}

.cal-detail__gone {
  margin-top: 11px;
  padding: 7px 10px;
  border-radius: 6px;
  background: var(--c-offbg);
}
</style>
