<script lang="ts" setup>
import { computed, ref } from 'vue'
import { daysBetween, formatDate } from '@/shared/lib/formats'
import { AppButton, SectionCard } from '@/shared/ui'
import { PlainTag } from '@/shared/ui/plain-tag'
import { breakWords } from '../../lib/break-words'
import { countOf } from '../../lib/client-words'
import { ackWord, packetLine, packetName } from '../../lib/packet-words'
import type { MqttBreak, MqttPacket } from '../../types'

// Why the connection broke: who ended it, with what reason, and what was said
// in the last second.
type Props = {
  // The last 20 at most, the newest first.
  breaks: MqttBreak[]
  total: number
  // Of the newest connection.
  keepAlive?: number | null
  // The first of them ended that one.
  isNewestBroken?: boolean
}
const props = defineProps<Props>()

const FEW = 4
const isAll = ref(false)
const shown = computed(() =>
  (isAll.value ? props.breaks : props.breaks.slice(0, FEW)).map((item, i) => ({
    item,
    words: breakWords(item, props.keepAlive, !!props.isNewestBroken && i === 0)
  }))
)
const hidden = computed(() => props.breaks.length - shown.value.length)
const forgotten = computed(() => Math.max(0, props.total - props.breaks.length))

const timeOf = (at: string) => formatDate(at, daysBetween(new Date(at), new Date()) === 0 ? 'HH:mm:ss' : 'D MMM HH:mm:ss')
const said = (p: MqttPacket) =>
  [p.dir === 'up' ? 'app:' : 'broker:', packetName(p), p.topic, packetLine(p), p.ack?.state !== 'none' && ackWord(p)?.text]
    .filter(Boolean)
    .join(' ')
</script>

<template>
  <SectionCard
    title="Why the connection broke"
    :count="total"
    flush
  >
    <ul class="break-list">
      <li
        v-for="({ item, words }, i) in shown"
        :key="`${item.at} ${i}`"
      >
        <time :datetime="item.at">{{ timeOf(item.at) }}</time>
        <div>
          <b>{{ words.title }}</b>
          <PlainTag
            v-if="words.tag"
            tone="err"
            class="break-list__tag"
          >
            {{ words.tag }}
          </PlainTag>
          <p
            v-for="line in words.lines"
            :key="line"
            class="break-list__dim"
          >
            {{ line }}
          </p>
          <template v-if="item.before.length">
            <p class="break-list__before">
              In the last second:
            </p>
            <ul class="break-list__said">
              <li
                v-for="packet in item.before"
                :key="packet.id"
              >
                {{ said(packet) }}
              </li>
            </ul>
          </template>
        </div>
      </li>
    </ul>
    <div
      v-if="hidden || forgotten"
      class="break-list__foot"
    >
      <AppButton
        v-if="hidden"
        data-test="mqtt-breaks-more"
        @click="isAll = true"
      >
        Show {{ hidden }} more
      </AppButton>
      <span
        v-if="forgotten"
        class="break-list__dim"
      >{{ countOf(forgotten, 'earlier one') }} not kept in detail</span>
    </div>
  </SectionCard>
</template>

<style lang="scss" scoped>
.break-list > li {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 10px;
  padding: 8px 14px;

  & + li {
    border-top: 1px solid var(--edge);
  }

  time {
    @apply font-mono;

    color: var(--text-3);
    font-size: 12px;
    line-height: 20px;
  }

  b {
    font-weight: 600;
  }
}

.break-list__tag {
  margin-left: 6px;
}

.break-list__dim,
.break-list__before {
  color: var(--text-2);
  font-size: 12.5px;
  overflow-wrap: anywhere;
}

.break-list__before {
  margin-top: 4px;
  color: var(--text-3);
}

.break-list__said {
  @apply font-mono;

  color: var(--text-2);
  font-size: 12px;
  line-height: 1.6;
  overflow-wrap: anywhere;
}

.break-list__foot {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 12px;
  align-items: center;
  padding: 8px 14px;
  border-top: 1px solid var(--edge);
}
</style>
