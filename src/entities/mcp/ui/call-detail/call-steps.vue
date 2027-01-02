<script lang="ts" setup>
import { computed } from 'vue'
import { countOf } from '@/shared/lib/formats/count-text'
import { SectionCard } from '@/shared/ui'
import { durationText, progressText } from '../../lib/call-words'
import type { McpCallDetail } from '../../types'

// What happened between the request and the answer: the rounds with a person,
// the progress the server told, and its log.
const props = defineProps<{ detail: McpCallDetail }>()

const ACTIONS: Record<string, string> = { accept: 'Accepted', decline: 'Declined', cancel: 'Closed without an answer' }
const isWaiting = computed(() => props.detail.call.state === 'waiting')
const questions = computed(() =>
  props.detail.questions.map((q) => ({
    ...q,
    after: durationText(q.asked_after_ms),
    said: q.action ? (ACTIONS[q.action] ?? q.action) : '',
    sent: q.reply == null ? '' : JSON.stringify(q.reply)
  }))
)
const progress = computed(() =>
  props.detail.progress.map((p) => ({
    ...p,
    text: [progressText(p), p.message].filter(Boolean).join(', '),
    share: p.total ? Math.min(100, (p.done / p.total) * 100) : null
  }))
)
</script>

<template>
  <SectionCard
    v-if="questions.length"
    :title="questions.length > 1 ? 'Questions to a person' : 'A question to a person'"
    flush
  >
    <ol class="call-steps">
      <li
        v-for="q in questions"
        :key="q.key"
      >
        <span class="call-steps__at">{{ q.after && `+${q.after}` }}</span>
        <div>
          <p>The server asked: <b>{{ q.text }}</b></p>
          <p v-if="q.said">
            The person: <b>{{ q.said }}</b> <code v-if="q.sent">{{ q.sent }}</code>
          </p>
          <p
            v-else
            class="call-steps__wait"
          >
            {{ isWaiting ? 'Waits for the person' : 'Nobody answered' }}
          </p>
        </div>
      </li>
    </ol>
    <p
      v-if="detail.call.rounds > 1"
      class="call-steps__note"
    >
      In the protocol these are {{ countOf(detail.call.rounds, 'request') }}. Here they are one call.
    </p>
  </SectionCard>

  <SectionCard
    v-if="progress.length"
    title="Progress"
    :count="progress.length"
    flush
  >
    <ol class="call-steps call-steps--scroll">
      <li
        v-for="(p, i) in progress"
        :key="i"
      >
        <span class="call-steps__at">+{{ durationText(p.at_ms) }}</span>
        <div>
          <p>{{ p.text }}</p>
          <span
            v-if="p.share !== null"
            class="call-steps__track"
            aria-hidden="true"
          ><span :style="{ width: `${p.share}%` }" /></span>
        </div>
      </li>
    </ol>
  </SectionCard>

  <SectionCard
    v-if="detail.log.length"
    title="Log of the server"
    :count="detail.log.length"
    flush
  >
    <ol
      class="call-steps call-steps--scroll"
      data-test="mcp-log"
    >
      <li
        v-for="(line, i) in detail.log"
        :key="i"
      >
        <span class="call-steps__at">+{{ durationText(line.at_ms) }}</span>
        <div>
          <p class="call-steps__from">
            {{ [line.level, line.logger].filter(Boolean).join(', ') }}
          </p>
          <p>{{ line.text }}</p>
        </div>
      </li>
    </ol>
  </SectionCard>
</template>

<style lang="scss" scoped>
.call-steps {
  font-size: 13px;

  li {
    display: grid;
    grid-template-columns: 68px minmax(0, 1fr);
    gap: 10px;
    padding: 8px 14px;
    overflow-wrap: anywhere;
  }

  li + li {
    border-top: 1px solid var(--edge);
  }

  code {
    @apply font-mono;

    color: var(--text-2);
    font-size: 12px;
  }
}

.call-steps--scroll {
  max-height: 20rem;
  overflow: auto;
}

.call-steps__at {
  @apply font-mono;

  color: var(--text-3);
  font-size: 12px;
  line-height: 20px;
}

.call-steps__from {
  color: var(--text-3);
  font-size: 12.5px;
}

.call-steps__wait {
  color: var(--warn);
}

.call-steps__note {
  padding: 8px 14px 10px;
  border-top: 1px solid var(--edge);
  color: var(--text-3);
  font-size: 12.5px;
}

.call-steps__track {
  display: block;
  height: 4px;
  margin-top: 3px;
  overflow: hidden;
  border-radius: 2px;
  background: var(--field);

  span {
    display: block;
    height: 100%;
    background: var(--link);
  }
}
</style>
