<script lang="ts" setup>
import { computed } from 'vue'
import { formatDate, fromNow } from '@/shared/lib/formats/date-time'
import { EventTag, EventTile, IconSvg } from '@/shared/ui'
import type { SentryFeedback } from '../../types'

type Props = {
  item: SentryFeedback
  // The Feedback tab links each entry to its error; the error page does not.
  showError?: boolean
  // What that error is called, when the page knows it.
  error?: { title: string; text: string }
}

const props = withDefaults(defineProps<Props>(), { showError: false, error: undefined })

const whenText = computed(() => fromNow(props.item.received_at))
const whenTitle = computed(() => formatDate(props.item.received_at))

const who = computed(() => props.item.name || props.item.email || 'Anonymous')

// Only web addresses become links: the text came from a browser form.
const pageUrl = computed(() => (/^https?:\/\//i.test(props.item.url) ? props.item.url : ''))

// The id as the SDK sent it: the server keeps the error under that uuid.
const errorLink = computed(() =>
  props.item.event_id ? `/sentry/event/${encodeURIComponent(props.item.event_id)}` : ''
)
</script>

<template>
  <article
    class="feedback-item"
    :class="{ 'feedback-item--card': showError }"
    data-test="sentry-feedback-item"
  >
    <div class="feedback-item__body">
      <p
        v-if="item.message"
        class="feedback-item__message"
      >
        {{ item.message }}
      </p>
      <p
        v-else
        class="feedback-item__message feedback-item__message--empty"
      >
        No message
      </p>

      <p class="feedback-item__who">
        <span class="feedback-item__name">{{ who }}</span>
        <a
          v-if="item.email && item.name"
          :href="`mailto:${item.email}`"
          class="feedback-item__link"
        >{{ item.email }}</a>
        <time
          class="feedback-item__time"
          :datetime="item.received_at"
          :title="whenTitle"
        >{{ whenText }}</time>
        <EventTag
          v-if="item.source === 'user_report'"
          title="Sent by an older SDK as a user report"
        >
          user report
        </EventTag>
      </p>

      <p
        v-if="item.url"
        class="feedback-item__url"
      >
        On
        <a
          v-if="pageUrl"
          :href="pageUrl"
          class="feedback-item__link"
          target="_blank"
          rel="noopener noreferrer"
        >{{ item.url }}</a>
        <span v-else>{{ item.url }}</span>
      </p>
    </div>

    <template v-if="showError">
      <RouterLink
        v-if="errorLink"
        :to="errorLink"
        class="feedback-item__error"
        data-test="sentry-feedback-error-link"
      >
        <EventTile
          type="sentry"
          size="s"
        />
        <span
          v-if="error"
          class="feedback-item__cause"
        >
          <span class="sr-only">The error behind it: </span>
          <b>{{ error.title }}</b>
          <span>{{ error.text }}</span>
        </span>
        <span v-else>Open the error behind it</span>
        <IconSvg
          name="chevron-right"
          size="sm"
        />
      </RouterLink>
      <p
        v-else
        class="feedback-item__standalone"
      >
        Sent without an error.
      </p>
    </template>
  </article>
</template>

<style lang="scss" scoped>
.feedback-item {
  min-width: 0;
  color: var(--text);
  font-size: 13px;
  line-height: 1.5;
}

.feedback-item--card {
  overflow: hidden;
  border: 1px solid var(--edge);
  border-radius: var(--card-r);
  background: var(--card);

  .feedback-item__body {
    padding: 14px 18px;
  }

  .feedback-item__message {
    font-size: 18px;
    font-weight: 600;
    line-height: 1.35;
    letter-spacing: -0.01em;
  }
}

.feedback-item__body {
  display: grid;
  gap: 6px;
}

.feedback-item__message {
  font-size: 14px;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.feedback-item .feedback-item__message--empty {
  color: var(--text-3);
  font-weight: 400;
}

.feedback-item__who {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 10px;
  align-items: center;
  color: var(--text-2);
  overflow-wrap: anywhere;
}

.feedback-item__name {
  font-weight: 600;
}

.feedback-item__link {
  color: var(--link);

  &:hover {
    text-decoration: underline;
  }
}

.feedback-item__time {
  color: var(--text-3);
}

.feedback-item__url {
  color: var(--text-2);
  overflow-wrap: anywhere;
}

.feedback-item__error,
.feedback-item__standalone {
  padding: 9px 18px;
  border-top: 1px solid var(--edge);
}

// Its name over what it says, as in a list of errors.
.feedback-item__cause {
  display: grid;
  min-width: 0;
  font-weight: 400;
  overflow-wrap: anywhere;

  > b {
    font-weight: 600;
  }

  > :last-child {
    color: var(--text-2);
  }
}

.feedback-item__standalone {
  color: var(--text-3);
}

.feedback-item__error {
  display: flex;
  gap: 10px;
  align-items: center;
  font-weight: 500;

  > :last-child {
    margin-left: auto;
    color: var(--text-3);
  }

  &:hover {
    background: var(--field);
  }

  &:focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: -2px;
  }
}
</style>
