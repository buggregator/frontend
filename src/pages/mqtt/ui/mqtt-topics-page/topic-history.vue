<script lang="ts" setup>
import { computed } from 'vue'
import { contentLine, senderText, type MqttMessage } from '@/entities/mqtt'
import { formatDate } from '@/shared/lib/formats'
import { AppButton, SearchField, SectionCard, SkeletonLoader } from '@/shared/ui'
import type { useTopicHistory } from '../../lib'

// The kept messages of a topic. A press on one compares the last one with it.
type Props = {
  of: ReturnType<typeof useTopicHistory>
  // Messages since the topic was first seen.
  count: number
  most: number
  newestId: number | null
  comparedId: number | null
}
const props = defineProps<Props>()
const emit = defineEmits<{ compare: [message: MqttMessage] }>()
const search = defineModel<string>('search', { default: '' })

const rows = computed(() => props.of.rows.value)
const state = computed(() => props.of.state.value)
const START = 300
const lineOf = (m: MqttMessage) => contentLine({ ...m, start: m.text?.slice(0, START) ?? null })
</script>

<template>
  <SectionCard
    title="History"
    :count="count"
    flush
    class="topic-history"
  >
    <div class="topic-history__tools">
      <SearchField
        v-model="search"
        :shortcut="false"
        label="Search in the messages of the topic"
        placeholder="Find in the messages"
      />
    </div>
    <SkeletonLoader
      v-if="state === 'loading' && !rows.length"
      variant="card"
      :rows="4"
      aria-label="Loading the messages"
    />
    <p
      v-else-if="state === 'error'"
      class="topic-history__note topic-history__error"
      role="alert"
    >
      Could not load the messages. {{ of.error.value }}
      <AppButton @click="of.load">
        Try again
      </AppButton>
    </p>
    <p
      v-else-if="!rows.length"
      class="topic-history__note"
      role="status"
    >
      {{ search.trim() ? 'Nothing matches.' : 'Its messages made room for newer ones.' }}
    </p>
    <ul
      v-else
      aria-label="Messages, the newest first"
      :aria-busy="state === 'loading'"
    >
      <li
        v-for="message in rows"
        :key="message.id"
      >
        <button
          type="button"
          class="topic-history__row"
          :class="{ 'topic-history__row--on': message.id === comparedId }"
          :aria-pressed="message.id === comparedId"
          :title="message.id === newestId ? 'The last message' : 'Compare the last message with this one'"
          :data-message="message.id"
          @click="emit('compare', message)"
        >
          <time
            :datetime="message.at"
            :title="formatDate(message.at, 'DD.MM.YYYY HH:mm:ss.SSS')"
          >{{ formatDate(message.at, 'HH:mm:ss') }}</time>
          <span class="topic-history__value">{{ lineOf(message) }}</span>
          <span class="topic-history__who">{{ senderText(message) }}</span>
        </button>
      </li>
    </ul>
    <div class="topic-history__note">
      <AppButton
        v-if="of.hasMore.value"
        :busy="of.isLoadingMore.value"
        data-test="mqtt-older"
        @click="of.loadMore"
      >
        {{ of.isLoadingMore.value ? 'Loading…' : 'Show older' }}
      </AppButton>
      <span
        v-if="of.error.value && state !== 'error'"
        class="topic-history__error"
        role="alert"
      >{{ of.error.value }}</span>
      <span>The last {{ most.toLocaleString('en-US') }} messages of a topic are kept. Press one to compare with it.</span>
    </div>
  </SectionCard>
</template>

<style lang="scss" scoped>
.topic-history {
  container-type: inline-size;
}

.topic-history__tools {
  display: flex;
  padding: 8px 14px;
}

.topic-history__row {
  display: grid;
  grid-template-columns: 62px minmax(0, 1fr) auto;
  gap: 10px;
  align-items: center;
  width: 100%;
  min-height: 30px;
  padding: 3px 14px;
  border-top: 1px solid var(--edge);
  text-align: left;

  &:hover {
    background: var(--field);
  }

  &:focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: -2px;
  }

  time {
    @apply font-mono;

    color: var(--text-3);
    font-size: 12px;
  }

  @media (max-width: 767px) {
    min-height: 44px;
  }
}

.topic-history__value {
  @apply font-mono;

  overflow: hidden;
  font-size: 12.5px;
  font-variant-ligatures: none;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.topic-history__who {
  max-width: 220px;
  overflow: hidden;
  color: var(--text-3);
  font-size: 12.5px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.topic-history__row--on,
.topic-history__row--on:hover {
  background: var(--chosen);

  time,
  .topic-history__who {
    color: var(--text);
  }
}

.topic-history__note {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 12px;
  align-items: center;
  padding: 10px 14px;
  border-top: 1px solid var(--edge);
  color: var(--text-3);
  font-size: 12.5px;
}

.topic-history__error {
  color: var(--err);
}

@container (max-width: 480px) {
  .topic-history__row {
    grid-template-columns: 62px minmax(0, 1fr);
  }

  .topic-history__who {
    grid-column: 2;
  }
}
</style>
