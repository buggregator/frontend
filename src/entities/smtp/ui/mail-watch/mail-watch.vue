<script lang="ts" setup>
import { useElementSize, useLocalStorage } from '@vueuse/core'
import { computed, ref } from 'vue'
import { formatDate } from '@/shared/lib/formats/date-time'
import { CodeSnippet, SectionCard, SegmentedControl } from '@/shared/ui'
import { receiverName } from '../../lib/mail-calendar'
import {
  WATCH_AROUND,
  WATCH_OPTIONS,
  WATCHES,
  watchContents,
  watchExcerpt,
  type WatchSize
} from '../../lib/mail-watch'
import { PART_VIEWS, type PartView } from '../../lib/part-views'
import type { SMTP, SMTPPart } from '../../types'
import WatchFrame from './watch-frame.vue'
import WatchLetter from './watch-letter.vue'
import WatchNotification from './watch-notification.vue'

// The Apple Watch version of a mail on the wrist (design #13593, B).
type Props = {
  part: SMTPPart
  mail: SMTP
  date: Date | null
}

const props = defineProps<Props>()

const shown = ref<PartView>('preview')

// The choice stays while the person goes from one mail to another.
const stored = useLocalStorage<WatchSize>('smtp-watch-size', '45')
const size = computed({
  get: () => (stored.value in WATCHES ? stored.value : '45'),
  set: (value) => (stored.value = value)
})

const title = computed(() => {
  const name = receiverName(props.mail.to)
  return name ? `On the watch of ${name}` : 'On the watch'
})
const letter = computed(() => ({
  from: props.mail.from?.[0]?.name || props.mail.from?.[0]?.email || 'Unknown sender',
  subject: props.mail.subject || 'No subject',
  time: props.date ? formatDate(props.date, 'HH:mm') : '',
  html: props.part.content
}))
const excerpt = computed(() => watchExcerpt(props.mail, props.part.content))
const contents = computed(() => watchContents(props.part.content))

const GAP = 18
const root = ref<HTMLElement | null>(null)
const { width: paneWidth } = useElementSize(root, { width: 800, height: 0 })
// A narrow pane: the watches are a strip to swipe.
const isStrip = computed(() => paneWidth.value < 588)
const scale = computed(() => {
  if (isStrip.value) return 1.12
  const room = (paneWidth.value - 2 * GAP) / 3
  return Math.min(1.16, room / (WATCHES[size.value].width + WATCH_AROUND.width))
})
const placeStyle = computed(() => ({
  width: `${(WATCHES[size.value].width + WATCH_AROUND.width) * scale.value}px`
}))
</script>

<template>
  <SectionCard
    flush
    :title="title"
  >
    <template #actions>
      <SegmentedControl
        v-if="shown === 'preview'"
        v-model="size"
        :options="WATCH_OPTIONS"
        label="Watch size"
        size="sm"
        test-prefix="mail-watch-"
      />
      <SegmentedControl
        v-model="shown"
        :options="PART_VIEWS"
        label="Watch part"
        size="sm"
        test-prefix="mail-watch-"
      />
    </template>

    <CodeSnippet
      v-if="shown === 'source'"
      language="html"
      :code="part.content"
      wrap
    />

    <div
      v-else
      class="mail-watch"
    >
      <div
        ref="root"
        class="mail-watch__places"
        :class="{ 'mail-watch__places--strip': isStrip }"
      >
        <section
          class="mail-watch__place"
          :style="placeStyle"
        >
          <h4>Notification</h4>
          <WatchFrame
            :size="size"
            :scale="scale"
            data-test="watch-notification"
          >
            <WatchNotification
              :from="letter.from"
              :subject="letter.subject"
              :excerpt="excerpt"
              :clock="letter.time"
              :lines="size === '45' ? 3 : 2"
            />
          </WatchFrame>
          <p>The sender, the subject and the beginning of the text.</p>
        </section>

        <section
          class="mail-watch__place"
          :style="placeStyle"
        >
          <h4>Opened</h4>
          <WatchFrame
            :size="size"
            :scale="scale"
          >
            <WatchLetter
              :mail="letter"
              title="The mail opened on the watch"
            />
          </WatchFrame>
          <p>The first screen. Scroll it as on the wrist.</p>
        </section>

        <section
          class="mail-watch__place"
          :style="placeStyle"
        >
          <h4>Scrolled to the end</h4>
          <WatchFrame
            :size="size"
            :scale="scale"
          >
            <WatchLetter
              :mail="letter"
              at-end
              title="The end of the mail on the watch"
            />
          </WatchFrame>
          <p>{{ contents }} A short mail looks as on the first screen.</p>
        </section>
      </div>
      <p class="mail-watch__about">
        Approximate: the look depends on the watch, its version and the size of the text the person
        chose. What is wider than the screen is cut off here.
      </p>
    </div>
    <p
      v-if="part.truncated"
      class="mail-watch__cut"
      data-test="part-truncated"
    >
      Cut at 1 MB, the whole message is in Raw
    </p>
  </SectionCard>
</template>

<style lang="scss" scoped>
.mail-watch {
  padding: 16px;
  background: var(--page);
  color: var(--text-2);
  font-size: 12.5px;
  line-height: 18px;
}

.mail-watch__places {
  display: flex;
  justify-content: center;
  gap: 18px;
}

.mail-watch__place {
  display: flex;
  flex: none;
  flex-direction: column;
  gap: 8px;

  h4 {
    color: var(--text);
    font-size: 13px;
    font-weight: 600;
    line-height: 20px;
  }
}

.mail-watch__places--strip {
  // To the edges of the card: 16 px is the padding around.
  justify-content: flex-start;
  margin: 0 -16px;
  padding: 0 16px 8px;
  overflow-x: auto;
  scroll-snap-type: x mandatory;
  scroll-padding: 16px;

  .mail-watch__place {
    scroll-snap-align: start;
  }
}

.mail-watch__about {
  margin-top: 12px;
}

.mail-watch__cut {
  padding: 8px 16px;
  color: var(--warn);
  font-size: 12.5px;
}
</style>
