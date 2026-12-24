<script lang="ts" setup>
import { storeToRefs } from 'pinia'
import { computed, ref } from 'vue'
import { useEvents } from '@/shared/lib/use-events'
import { useSettingsStore } from '@/shared/stores'
import type { NormalizedEvent } from '@/shared/types'
import { CopyButton, HighlightText, PreviewCard } from '@/shared/ui'
import {
  levelTone,
  messageTitle,
  monologContextFacts,
  monologLevelKey,
  useMonologInlineDetails
} from '../../lib'
import type { Monolog } from '../../types'
import { MonologBody } from '../monolog-body'

type Props = {
  event: NormalizedEvent<Monolog>
}

const props = defineProps<Props>()
// Computed, not copies: the server may update the record in place (#7692).
const payload = computed(() => props.event.payload)
const message = computed(() => messageTitle(payload.value.message))
const level = computed(() => monologLevelKey(payload.value.level, payload.value.level_name))

const REST_LINES = 8
const isLong = computed(
  () => message.value.rest.length > 800 || message.value.rest.split('\n').length > REST_LINES
)
const isOpen = ref(false)

// Context and extra under the message, only with the setting on (frontend#283);
// without it the first plain values of the context.
const { isMonologInlineContext } = storeToRefs(useSettingsStore())
const { events } = useEvents()
const { context, extra, isShown, isContextBig, isExtraBig } = useMonologInlineDetails(
  props.event.id,
  () => props.event.payload,
  isMonologInlineContext,
  (id) => events.getItem(id)
)
const facts = computed(() => (isShown.value ? [] : monologContextFacts(payload.value.context, 6, 60)))
</script>

<template>
  <PreviewCard
    :event="event"
    :title="message.title"
  >
    <p
      v-if="message.rest"
      class="monolog-card__rest"
      :class="{ 'monolog-card__rest--cut': isLong && !isOpen }"
    >
      <HighlightText :text="message.rest" />
    </p>
    <button
      v-if="isLong"
      type="button"
      class="monolog-card__more"
      :aria-expanded="isOpen"
      @click="isOpen = !isOpen"
    >
      {{ isOpen ? 'Show less' : 'Show the whole message' }}
    </button>

    <MonologBody
      v-if="isShown"
      class="monolog-card__details"
      :context="context"
      :extra="extra"
      :context-depth="isContextBig ? -1 : 1"
      :extra-depth="isExtraBig ? -1 : 1"
    />

    <template #facts>
      <!-- A narrow card hides the labels at its top. -->
      <b
        class="monolog-card__level"
        :class="`monolog-card__level--${levelTone(level) ?? 'plain'}`"
        data-test="monolog-card-level"
      >{{ payload.level_name || level.toUpperCase() }}</b>
      <span
        v-for="fact in facts"
        :key="fact.name"
      >{{ fact.name }} <b><HighlightText :text="fact.value" /></b></span>
      <CopyButton
        icon-only
        class="monolog-card__copy"
        :text="payload.message"
        label="Copy the message"
      />
    </template>
  </PreviewCard>
</template>

<style lang="scss" scoped>
.monolog-card__rest {
  @apply font-mono;

  margin-top: 2px;
  color: var(--text-2);
  font-size: 12.5px;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.monolog-card__rest--cut {
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 8;
}

.monolog-card__more {
  color: var(--link);
  font-weight: 500;

  &:hover {
    text-decoration: underline;
  }

  &:focus-visible {
    outline: 2px solid var(--focus);
    border-radius: 3px;
  }
}

.monolog-card__details {
  margin-top: 8px;
}

// No taller than the line of the facts; on a phone too, the area to tap stays 44 px.
.monolog-card__copy {
  --f-h-phone: 28px;

  margin-block: -5px;
}

.monolog-card__level {
  display: none;

  @each $tone in err, warn, info {
    &.monolog-card__level--#{$tone} {
      color: var(--#{$tone});
    }
  }
}

@container card (max-width: 640px) {
  .monolog-card__level {
    display: inline;
  }
}
</style>
