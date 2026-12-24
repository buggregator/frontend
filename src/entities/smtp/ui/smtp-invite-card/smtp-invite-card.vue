<script lang="ts" setup>
import { computed } from 'vue'
import {
  attendeeStatusLabel,
  formatInviteWhen,
  inviteState,
  inviteStateLabel,
  personLabel,
  repeatLabel,
} from '../../lib/smtp-parts'
import type { SMTPCalendar } from '../../types'

// The invite of an email (#6829, option B): what, when (in the viewer's
// zone when the sender's zone is known), where, who; a cancelled one is marked.
type Props = {
  calendar: SMTPCalendar
}

const props = defineProps<Props>()

const state = computed(() => inviteState(props.calendar))
const when = computed(() => formatInviteWhen(props.calendar))
const repeats = computed(() => repeatLabel(props.calendar.rrule))
const attendees = computed(() => props.calendar.attendees ?? [])
// The invite is untrusted mail: only http(s) becomes a link (no javascript:).
const isLink = (value?: string) => !!value && /^https?:\/\//i.test(value)
</script>

<template>
  <section
    class="smtp-invite"
    :class="`smtp-invite--${state}`"
    aria-labelledby="smtp-invite-title"
  >
    <header class="smtp-invite__head">
      <span class="smtp-invite__state">{{ inviteStateLabel[state] }}</span>
      <span
        v-if="calendar.method"
        class="smtp-invite__method"
      >{{ calendar.method }}</span>
    </header>

    <div class="smtp-invite__body">
      <h3
        id="smtp-invite-title"
        class="smtp-invite__summary"
      >
        {{ calendar.summary || '(no title)' }}
      </h3>

      <dl class="smtp-invite__rows">
        <div
          v-if="when"
          class="smtp-invite__row"
        >
          <dt>When</dt>
          <dd data-test="invite-when">
            {{ when }}
            <span
              v-if="repeats"
              class="smtp-invite__muted"
            ><br>{{ repeats }}</span>
          </dd>
        </div>

        <div
          v-if="calendar.location"
          class="smtp-invite__row"
        >
          <dt>Where</dt>
          <dd>
            <a
              v-if="isLink(calendar.location)"
              :href="calendar.location"
              target="_blank"
              rel="noopener noreferrer"
              class="smtp-invite__link"
            >{{ calendar.location }}</a>
            <template v-else>
              {{ calendar.location }}
            </template>
          </dd>
        </div>

        <div
          v-if="calendar.organizer && personLabel(calendar.organizer)"
          class="smtp-invite__row"
        >
          <dt>Organizer</dt>
          <dd class="smtp-invite__mono">
            {{ personLabel(calendar.organizer) }}
          </dd>
        </div>

        <div
          v-if="attendees.length"
          class="smtp-invite__row"
        >
          <dt>Guests <span class="smtp-invite__muted">{{ attendees.length }}</span></dt>
          <dd>
            <ul class="smtp-invite__guests">
              <li
                v-for="(guest, i) in attendees"
                :key="guest.email || i"
                class="smtp-invite__guest"
              >
                <span class="smtp-invite__mono">{{ personLabel(guest) }}</span>
                <span
                  v-if="guest.status"
                  class="smtp-invite__rsvp"
                  :class="`smtp-invite__rsvp--${guest.status.toLowerCase()}`"
                >{{ attendeeStatusLabel(guest.status) }}</span>
              </li>
            </ul>
          </dd>
        </div>

        <div
          v-if="calendar.url"
          class="smtp-invite__row"
        >
          <dt>Link</dt>
          <dd>
            <a
              v-if="isLink(calendar.url)"
              :href="calendar.url"
              target="_blank"
              rel="noopener noreferrer"
              class="smtp-invite__link"
            >{{ calendar.url }}</a>
            <template v-else>
              {{ calendar.url }}
            </template>
          </dd>
        </div>
      </dl>

      <p
        v-if="calendar.description"
        class="smtp-invite__description"
      >
        {{ calendar.description }}
      </p>
    </div>
  </section>
</template>

<style lang="scss" scoped>
.smtp-invite {
  container: invite / inline-size;
  overflow: hidden;
  border: 1px solid var(--edge);
  border-radius: var(--card-r);
  background: var(--card);
  color: var(--text);
  font-size: 13px;
}

.smtp-invite__head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 18px 0;
}

.smtp-invite__state {
  color: var(--info);
  font-weight: 600;

  .smtp-invite--cancelled & {
    color: var(--err);
  }
}

.smtp-invite__method {
  @apply font-mono;

  color: var(--text-3);
  font-size: 11.5px;
}

.smtp-invite__body {
  padding: 4px 18px 18px;
}

.smtp-invite__summary {
  margin-bottom: 12px;
  font-size: 18px;
  font-weight: 600;
  line-height: 1.3;
  overflow-wrap: anywhere;

  .smtp-invite--cancelled & {
    color: var(--text-2);
    text-decoration: line-through;
  }
}

.smtp-invite__rows {
  display: grid;
  gap: 5px;
}

.smtp-invite__row {
  display: grid;
  grid-template-columns: 92px minmax(0, 1fr);
  gap: 0 10px;

  dt {
    color: var(--text-3);
  }

  dd {
    overflow-wrap: anywhere;
  }
}

.smtp-invite__muted {
  color: var(--text-3);
}

.smtp-invite__link {
  color: var(--link);

  &:hover {
    text-decoration: underline;
  }
}

.smtp-invite__guests {
  display: grid;
  gap: 4px;
}

.smtp-invite__guest {
  display: flex;
  flex-wrap: wrap;
  gap: 0 8px;
}

.smtp-invite__rsvp {
  color: var(--text-2);
}

.smtp-invite__rsvp--accepted {
  color: var(--ok);
}

.smtp-invite__rsvp--declined {
  color: var(--err);
}

.smtp-invite__rsvp--tentative {
  color: var(--warn);
}

.smtp-invite__description {
  max-height: 12rem;
  margin-top: 12px;
  padding-top: 12px;
  overflow-y: auto;
  border-top: 1px solid var(--edge);
  color: var(--text-2);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

@container invite (max-width: 420px) {
  .smtp-invite__row {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
