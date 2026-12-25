<script lang="ts" setup>
import { computed, ref } from 'vue'
import { useShowMore } from '@/shared/lib/message-text'
import type { NormalizedEvent } from '@/shared/types'
import { HighlightText } from '@/shared/ui'
import { CodeCopy, MessageFrame, MessageText } from '@/shared/ui/message-text'
import { senderName } from '../../lib/phone'
import { smsFacts } from '../../lib/sms-facts'
import type { SmsPayload } from '../../types'
import SmsPartsBar from './sms-parts-bar.vue'

// An SMS on its card, as a phone shows it (#12728): the whole text in a bubble.
const props = defineProps<{ event: NormalizedEvent<SmsPayload> }>()

const facts = computed(() => smsFacts(props.event.payload))
const code = computed(() => facts.value.code?.value ?? '')

const box = ref<HTMLElement | null>(null)
const { isOpen, isCut, room, toggle } = useShowMore(() => props.event.id, box)
</script>

<template>
  <MessageFrame
    hugs
    :has-more="isCut || isOpen"
    :is-open="isOpen"
    more-label="Show the whole text"
    @toggle="toggle"
  >
    <div>
      <p class="sms-bubble__who">
        <b class="sms-bubble__from"><HighlightText :text="senderName(event.payload.from ?? '')" /></b>
        to <HighlightText :text="event.payload.to || 'no recipient'" />
      </p>
      <!-- An SMS has no subject: its text is what opens it. -->
      <RouterLink
        :to="`/sms/${event.id}`"
        class="sms-bubble"
        data-test="sms-card-text"
      >
        <div
          ref="box"
          class="sms-bubble__text"
          :class="{ 'sms-bubble__text--cut': isCut, 'sms-bubble__text--open': isOpen }"
          :style="{ '--room': room }"
        >
          <MessageText
            v-if="event.payload.message?.trim()"
            :text="event.payload.message"
            :code="code"
          />
          <i
            v-else
            class="sms-bubble__none"
          >No text</i>
        </div>
      </RouterLink>
    </div>

    <template #side>
      <CodeCopy
        v-if="code"
        :code="code"
      />
      <SmsPartsBar
        v-if="facts.count.parts > 1"
        :count="facts.count"
      />
    </template>
  </MessageFrame>
</template>

<style lang="scss" scoped>
.sms-bubble__who {
  margin-bottom: 5px;
  color: var(--text-3);
  overflow-wrap: anywhere;
}

.sms-bubble__from {
  color: var(--text);
  font-weight: 600;
}

.sms-bubble {
  --bubble: color-mix(in srgb, var(--type-sms) 20%, var(--card));
  --message-link: inherit;
  --message-link-line: underline;

  position: relative;
  display: block;
  width: fit-content;
  min-width: 60px;
  max-width: 480px;
  margin-left: 7px;
  padding: 9px 14px 10px;
  border-radius: 17px 17px 17px 5px;
  background: var(--bubble);
  color: var(--text);
  font-size: 14.5px;
  line-height: 21px;

  &::before {
    content: '';
    position: absolute;
    bottom: 0;
    left: -7px;
    width: 16px;
    height: 15px;
    background: var(--bubble);
    clip-path: path('M8 0V15H0Q7 11 8 0Z M7 0H16V15H7Z');
  }

  &:focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: 2px;
  }
}

.sms-bubble__text {
  max-height: max(168px, var(--room));
  overflow: hidden;
}

.sms-bubble__text--cut {
  mask: linear-gradient(#000 calc(100% - 42px), transparent);
}

.sms-bubble__none {
  color: var(--text-2);
}

@container card (max-width: 700px) {
  .sms-bubble {
    max-width: calc(100% - 26px);
  }

  .sms-bubble__text {
    max-height: max(189px, var(--room));
  }
}

.sms-bubble .sms-bubble__text--open {
  max-height: none;
}
</style>
