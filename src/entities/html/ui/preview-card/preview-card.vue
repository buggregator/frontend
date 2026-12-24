<script lang="ts" setup>
import { computed } from 'vue'
import type { NormalizedEvent } from '@/shared/types'
import { EmailHtmlFrame, PreviewCard } from '@/shared/ui'
import { htmlTitle } from '../../lib/html-event'
import type { HtmlPayload } from '../../types'

type Props = {
  event: NormalizedEvent<HtmlPayload>
}

const props = defineProps<Props>()

const eventLink = computed(() => `/html/${props.event.id}`)
const title = computed(() => htmlTitle(props.event.payload))
const markup = computed(() => props.event.payload.html ?? '')
const text = computed(() => (markup.value ? '' : props.event.payload.text || ''))
// A thumbnail: no scrollbar inside the frame.
const thumb = computed(() => `<style>html,body{overflow:hidden}</style>${markup.value}`)
</script>

<template>
  <PreviewCard
    :event="event"
    :title="title"
    :subtitle="text"
  >
    <!-- A picture of the sender's page. Its CSS
         applies, its scripts do not run here: a page that sends events from
         a script would start a new one with every card. They run on the
         event page. The card is the link; the frame takes no clicks. -->
    <RouterLink
      :to="eventLink"
      class="html-card"
      data-test="html-card"
    >
      <span
        v-if="markup"
        class="html-card__thumb"
        aria-hidden="true"
      >
        <EmailHtmlFrame
          class="html-card__frame"
          :html="thumb"
          :title="title"
          tabindex="-1"
          loading="lazy"
        />
      </span>

      <!-- The server leaves the markup out of the feed when it is over 32 KB. -->
      <span
        class="html-card__open"
        :data-test="markup ? 'html-card-open' : 'html-card-truncated'"
      >{{ markup ? 'Open the page' : 'Large page: open it to see it' }}</span>
    </RouterLink>
  </PreviewCard>
</template>

<style lang="scss" scoped>
.html-card {
  display: block;
  margin-top: 6px;
  border-radius: 6px;

  &:focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: 2px;
  }

  &:hover .html-card__open {
    text-decoration: underline;
  }
}

.html-card__thumb {
  // Pages are drawn for a white ground, as in mail previews.
  display: block;
  height: 256px;
  overflow: hidden;
  border: 1px solid var(--edge);
  border-radius: 6px;
  background: #fff;
  pointer-events: none;
}

.html-card__frame {
  // Beats the 60vh min-height the mail preview sets on every iframe.
  @apply block w-full h-full min-h-0 border-0;
}

.html-card__open {
  display: block;
  margin-top: 5px;
  color: var(--link);
  font-weight: 500;
}
</style>
