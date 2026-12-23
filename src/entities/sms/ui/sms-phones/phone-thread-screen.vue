<script lang="ts" setup>
import { computed, onMounted, ref, watch } from 'vue'
import { IconSvg } from '@/shared/ui'
import { senderName, type PhoneMessage, type PhoneOs } from '../../lib/phone'
import { threadTime } from '../../lib/phone-history'
import { smsFacts, type SmsFacts } from '../../lib/sms-facts'
import { textPieces } from '../../lib/text-pieces'
import PhoneAvatar from './phone-avatar.vue'
import PhoneEmpty from './phone-empty.vue'

type Props = {
  os: PhoneOs
  message: PhoneMessage
  // Earlier SMS of the same sender, the oldest first.
  before: PhoneMessage[]
  facts: SmsFacts
}

const props = defineProps<Props>()

const bubbles = computed(() => [
  ...props.before.map((m) => ({ ...m, pieces: textPieces(m.message, smsFacts(m)) })),
  { ...props.message, pieces: textPieces(props.message.message, props.facts) }
])
const isCurrent = (id: string) => id === props.message.id

// The phone opens a thread at its newest SMS, a long one at its first line.
const messagesEl = ref<HTMLElement | null>(null)
const showNewest = () => {
  const el = messagesEl.value
  const newest = el?.querySelector<HTMLElement>('[data-current]')
  if (el && newest) el.scrollTop = newest.offsetTop
}
onMounted(showNewest)
watch(() => [props.before.length, props.message.id, props.os], showNewest, { flush: 'post' })
</script>

<template>
  <div
    class="thread"
    :class="`thread--${os}`"
  >
    <div class="thread__head">
      <span
        class="thread__back"
        aria-hidden="true"
      >
        <IconSvg
          name="chevron-right"
          class="thread__back-icon"
        />
      </span>
      <PhoneAvatar
        :from="message.from"
        class="thread__avatar"
      />
      <span class="thread__from">{{ senderName(message.from) }}</span>
    </div>

    <!-- A long thread scrolls: it takes the focus so that keys reach it. -->
    <div
      ref="messagesEl"
      class="thread__messages"
      role="group"
      tabindex="0"
      :aria-label="`Messages from ${senderName(message.from)}`"
    >
      <div class="thread__day">
        Text message
      </div>
      <div
        v-for="bubble in bubbles"
        :key="bubble.id"
        class="thread__item"
        :data-current="isCurrent(bubble.id) || undefined"
      >
        <div class="thread__day">
          {{ threadTime(bubble.date, message.date) }}
        </div>
        <PhoneEmpty v-if="!bubble.message" />
        <!-- One line on purpose: every space here would be a space of the SMS. -->
        <!-- eslint-disable vue/singleline-html-element-content-newline, vue/multiline-html-element-content-newline, vue/html-indent, vue/max-attributes-per-line -->
        <!-- prettier-ignore -->
        <div
          v-else
          class="thread__bubble"
          data-test="phone-bubble"
        ><template v-for="(piece, i) in bubble.pieces" :key="i"><span v-if="piece.kind === 'text'" :class="piece.mark && `thread__mark--${piece.mark}`">{{ piece.text }}</span></template></div>
        <!-- eslint-enable -->
      </div>
      <span v-if="os === 'android' && facts.code" class="thread__suggestion">
        <IconSvg name="copy" size="sm" />Copy {{ facts.code.value }}
      </span>
    </div>

    <div v-if="os === 'android' && facts.sender === 'name'" class="thread__no-reply">
      You can’t reply to this sender
    </div>
    <div v-else class="thread__field" aria-hidden="true">Text message</div>
  </div>
</template>

<style lang="scss" scoped>
.thread {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
}

.thread__head {
  position: relative;
  display: flex;
  flex: none;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 2px 12px 10px;
  border-bottom: 1px solid var(--p-line);
  font-size: 14px;
  font-weight: 600;

  .thread--android & {
    flex-direction: row;
    gap: 12px;
    padding: 8px 14px;
    border: 0;
    font-size: 18px;
    font-weight: 500;
  }
}

.thread__back {
  position: absolute;
  top: 4px;
  left: 10px;
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  background: var(--p-field);

  .thread--android & {
    position: static;
    background: none;
  }
}

.thread__back-icon {
  width: 22px;
  height: 22px;
  transform: rotate(180deg);
}

.thread__avatar {
  --avatar: 52px;

  .thread--android & {
    --avatar: 38px;
  }
}

.thread__from {
  max-width: 230px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.thread__messages {
  position: relative;
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 6px;
  min-height: 0;
  padding: 12px 16px;
  overflow-y: auto;
  scrollbar-width: none;

  &:focus-visible {
    outline: 3px solid var(--p-link);
    outline-offset: -3px;
  }
}

.thread__item {
  display: flex;
  flex: none;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
}

.thread__day {
  align-self: center;
  margin: 6px 0 4px;
  color: var(--p-second);
  font-size: 12.5px;
  font-weight: 500;
}

.thread__bubble {
  max-width: 78%;
  padding: 9px 14px;
  border-radius: 20px;
  background: var(--p-bubble);
  font-size: 16.5px;
  line-height: 1.32;
  overflow-wrap: anywhere;
  white-space: pre-wrap;

  .thread--android & {
    max-width: 80%;
    border-radius: 22px;
    font-size: 16px;
    line-height: 1.4;
  }
}

.thread__mark--link {
  color: var(--p-link);
  text-decoration: underline;
}

.thread--ios .thread__mark--code {
  text-decoration: underline;
  text-underline-offset: 3px;
}

.thread__suggestion {
  display: inline-flex;
  flex: none;
  align-items: center;
  align-self: flex-start;
  gap: 7px;
  padding: 7px 13px;
  border: 1px solid var(--p-second);
  border-radius: 10px;
  font-size: 14.5px;
  font-weight: 500;
}

.thread__field,
.thread__no-reply {
  display: flex;
  flex: none;
  align-items: center;
  height: 40px;
  margin: 6px 14px 30px;
  color: var(--p-second);
}

.thread__field {
  padding: 0 15px;
  border: 1px solid var(--p-line);
  border-radius: 20px;
  font-size: 16px;

  .thread--android & {
    height: 46px;
    border: 0;
    border-radius: 23px;
    background: var(--p-field);
  }
}

.thread__no-reply {
  justify-content: center;
  font-size: 14px;
}
</style>
