<script lang="ts" setup>
import { computed, nextTick, ref } from 'vue'
import { copyTextToClipboard } from '@/shared/lib/clipboard'
import { AppButton, EventTag, IconSvg, SectionCard } from '@/shared/ui'
import { frameGroups, traceText } from '../../lib/frame-groups'
import { topFrame } from '../../lib/frames'
import type { SentryException } from '../../types'
import SentryExceptionFrame from './sentry-exception-frame.vue'

type Props = {
  exception: SentryException
  maxFrames?: number
  // The message is in the head of the page already.
  hideMessage?: boolean
}

const props = withDefaults(defineProps<Props>(), { maxFrames: 0 })

const frames = computed(() =>
  (props.exception?.stacktrace?.frames ?? []).slice(-props.maxFrames).reverse()
)

// The place of the error is open, the same one the feed shows.
const openFrame = computed(() => {
  const place = topFrame(props.exception)
  return Math.max(0, frames.value.findIndex((f) => f === place))
})

const groups = computed(() => frameGroups(frames.value, openFrame.value))
const unfolded = ref(new Set<number>())
const list = ref<HTMLElement | null>(null)
// The button goes away: the focus moves on to the first frame it opened.
const unfold = async (index: number) => {
  unfolded.value.add(index)
  await nextTick()
  const frame = list.value?.querySelector<HTMLElement>(`[data-frame="${index}"]`)
  ;(frame?.querySelector<HTMLElement>('a, button') ?? frame)?.focus()
}

const mechanism = computed(() => props.exception.mechanism)

const copied = ref(false)
const copyTrace = async () => {
  await copyTextToClipboard(traceText(props.exception))
  copied.value = true
  setTimeout(() => (copied.value = false), 1500)
}
</script>

<template>
  <SectionCard
    :title="exception.type"
    flush
  >
    <template #tags>
      <EventTag v-if="mechanism?.type">
        {{ mechanism.type }}
      </EventTag>
      <EventTag
        v-if="mechanism?.handled !== undefined"
        :tone="mechanism.handled ? 'ok' : 'err'"
      >
        {{ mechanism.handled ? 'Handled' : 'Unhandled' }}
      </EventTag>
    </template>
    <template
      v-if="frames.length"
      #actions
    >
      <AppButton
        size="sm"
        variant="quiet"
        :icon="copied ? 'check' : 'copy'"
        :label="copied ? 'Copied' : 'Copy trace'"
        @click="copyTrace"
      />
    </template>

    <pre
      v-if="exception.value && !hideMessage"
      class="exception__message"
    >{{ exception.value }}</pre>

    <div ref="list">
      <template
        v-for="group in groups"
        :key="group.frames[0].index"
      >
        <button
          v-if="group.library && !unfolded.has(group.frames[0].index)"
          type="button"
          class="exception__library"
          @click="unfold(group.frames[0].index)"
        >
          <IconSvg
            name="chevron-down"
            size="sm"
          />
          {{ group.frames.length }} frames of libraries
        </button>
        <template v-else>
          <SentryExceptionFrame
            v-for="{ frame, index } in group.frames"
            :key="index"
            :frame="frame"
            :is-open="index === openFrame"
            :data-frame="index"
            tabindex="-1"
          />
        </template>
      </template>
    </div>
  </SectionCard>
</template>

<style lang="scss" scoped>
.exception__message {
  @apply font-mono;

  padding: 10px 14px 12px;
  border-bottom: 1px solid var(--edge);
  color: var(--text-2);
  font-size: 12.5px;
  line-height: 1.6;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.exception__library {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 7px 14px;
  border-bottom: 1px solid var(--edge);
  color: var(--text-3);
  font-size: 12.5px;

  &:last-child {
    border-bottom: 0;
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
