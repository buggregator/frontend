<script lang="ts" setup>
import { computed } from 'vue'
import { countOf } from '@/shared/lib/formats/count-text'
import { EventNote, KeyValues, SectionCard } from '@/shared/ui'
import { StateWord } from '@/shared/ui/state-word'
import { clientEnd, clientTrouble, isNewestBroken } from '../../lib/break-words'
import { clientState, linkRows, subState } from '../../lib/client-words'
import { codeHelp, codeTag, codeText } from '../../lib/code-words'
import type { MqttClientDetail } from '../../types'
import BreakList from './break-list.vue'

// One client: how it is, what it may not do, why its connection broke. The talk
// comes under it.
const props = defineProps<{ detail: MqttClientDetail }>()

const client = computed(() => props.detail.client)
const trouble = computed(() => clientTrouble(props.detail))
const refused = computed(() => props.detail.refusals.reduce((n, { count }) => n + count, 0))
// Of the newest ones first; the rest is in the talk.
const SHOWN = 3
const refusals = computed(() => props.detail.refusals.slice(0, SHOWN))
const moreRefusals = computed(() => props.detail.refusals.length - refusals.value.length)
// Before 5.0 a broker has no word for «refused».
const isMute = computed(() => client.value.state === 'online' && !!client.value.version?.startsWith('3') && client.value.sent > 0)
</script>

<template>
  <article class="client-detail">
    <header class="client-detail__head">
      <h2>{{ client.name }}</h2>
      <StateWord :word="clientState(client, clientEnd(detail))" />
    </header>

    <EventNote
      v-if="trouble"
      tone="err"
      icon="lock"
      data-test="mqtt-trouble"
    >
      <b>{{ trouble.title }}<template v-if="!/[.?!]$/.test(trouble.title)">.</template></b>
      <p
        v-for="line in trouble.lines"
        :key="line"
      >
        {{ line }}
      </p>
    </EventNote>
    <EventNote
      v-if="refused"
      tone="err"
      icon="lock"
      data-test="mqtt-refusals"
    >
      <b>The broker refused {{ countOf(refused, 'message') }}.</b>
      <p
        v-for="item in refusals"
        :key="`${item.topic} ${item.code}`"
      >
        <template v-if="item.code === 0x87">
          This client may not write to <code>{{ item.topic }}</code>.
        </template>
        <template v-else>
          To <code>{{ item.topic }}</code>.
        </template>
        {{ codeText(item.code) }}, {{ codeTag(item.code) }}. {{ codeHelp(item.code) }}
      </p>
      <p v-if="moreRefusals">
        And to {{ countOf(moreRefusals, 'other topic') }}.
      </p>
    </EventNote>
    <EventNote
      v-else-if="isMute"
      tone="info"
    >
      <b>MQTT {{ client.version }}.</b>
      <p>This version cannot say «refused»: a broker answers «accepted» even when it drops the message.</p>
    </EventNote>

    <div class="client-detail__cols">
      <SectionCard
        title="Connection"
        flush
      >
        <KeyValues :rows="linkRows(client, detail.link)" />
      </SectionCard>
      <SectionCard
        title="Listens to"
        :count="detail.subs.length"
        flush
      >
        <ul
          v-if="detail.subs.length"
          class="client-detail__subs"
        >
          <li
            v-for="sub in detail.subs"
            :key="sub.filter"
          >
            <span class="client-detail__filter">{{ sub.filter }}</span>
            <span :class="subState(sub).isRefused ? 'client-detail__bad' : 'client-detail__dim'">{{ subState(sub).text }}</span>
          </li>
        </ul>
        <p
          v-else
          class="client-detail__none"
        >
          This client listens to nothing.
        </p>
      </SectionCard>
    </div>

    <BreakList
      v-if="detail.breaks.length"
      :key="client.name"
      :breaks="detail.breaks"
      :total="client.breaks"
      :keep-alive="detail.link?.keep_alive_s"
      :is-newest-broken="isNewestBroken(detail)"
    />
  </article>
</template>

<style lang="scss" scoped>
.client-detail {
  container-type: inline-size;
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}

.client-detail__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 12px;

  h2 {
    @apply font-mono;

    min-width: 0;
    font-size: 17px;
    font-weight: 600;
    overflow-wrap: anywhere;
  }
}

.client-detail__cols {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 12px;
  align-items: start;

  @container (max-width: 640px) {
    grid-template-columns: minmax(0, 1fr);
  }
}

.client-detail__subs li {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 14px;
  align-items: center;
  justify-content: space-between;
  min-height: 36px;
  padding: 6px 14px;

  & + li {
    border-top: 1px solid var(--edge);
  }
}

.client-detail__filter {
  @apply font-mono;

  min-width: 0;
  font-size: 12.5px;
  overflow-wrap: anywhere;
}

.client-detail__dim,
.client-detail__bad {
  color: var(--text-3);
  font-size: 12.5px;
}

.client-detail__bad {
  color: var(--err);
}

.client-detail__none {
  padding: 12px 14px;
  color: var(--text-2);
}
</style>
