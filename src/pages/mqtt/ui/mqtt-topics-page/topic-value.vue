<script lang="ts" setup>
import { computed, ref, watch } from 'vue'
import { bytesOf, countChanges, diffLines, foldSame, valueLines, type DiffLine, type MqttMessage } from '@/entities/mqtt'
import { formatDate, useFormats } from '@/shared/lib/formats'
import { hexDump } from '@/shared/lib/hex-dump'
import { AppButton, CodeSnippet, CopyButton, SectionCard, SegmentedControl } from '@/shared/ui'
import { DiffLines } from '@/shared/ui/diff-lines'

// The last value of a topic: what has changed in it, all of it, its bytes.
type Props = {
  message: MqttMessage
  // What it is compared with; null: no other one is kept.
  was: MqttMessage | null
  // No other one ever came.
  isFirst: boolean
  // The person picked `was` in the history.
  isPicked: boolean
  // What a chart can show, and what it shows.
  numbers: string[]
  charted: string | null
}
const props = defineProps<Props>()
const emit = defineEmits<{ previous: []; chart: [field: string] }>()
const { formatFileSize } = useFormats()

type View = 'diff' | 'value' | 'bytes'
const VIEWS: { value: View; label: string }[] = [
  { value: 'diff', label: 'Difference' },
  { value: 'value', label: 'Value' },
  { value: 'bytes', label: 'Bytes' }
]
const view = ref<View>('diff')
watch(() => props.isPicked && props.was?.id, (picked) => {
  if (picked) view.value = 'diff'
})

const now = computed(() => valueLines(props.message))
const changed = computed<DiffLine[]>(() => (props.was ? diffLines(valueLines(props.was), now.value) : now.value))
// Of what is the same the long runs are folded: «Value» has all of it.
const count = computed(() => countChanges(changed.value))
const compared = computed(() => {
  if (!props.was) return props.isFirst ? 'The first message, nothing to compare with' : 'No older message is kept, nothing to compare with'
  const other = props.isPicked ? formatDate(props.was.at, 'HH:mm:ss') : 'the previous message'
  const { added, removed } = count.value
  // Of a large message only the beginning is kept: nothing is known of the rest.
  const isCut = props.message.truncated || props.was.truncated
  if (added || removed) return `Compared with ${other}${isCut ? ', only the kept beginning' : ''}: +${added} −${removed}`
  if (isCut) return `The kept beginning is the same as ${props.isPicked ? 'at' : 'in'} ${other}`
  return `The same as ${props.isPicked ? 'at ' : ''}${other}`
})

// A long value is drawn in part: thousands of lines would hold the page up.
const MOST_LINES = 300
const isWhole = ref(false)
watch(() => props.message.topic_id, () => (isWhole.value = false))
const all = computed<DiffLine[]>(() => (view.value === 'diff' ? foldSame(changed.value) : now.value))
const shown = computed(() => (isWhole.value ? all.value : all.value.slice(0, MOST_LINES)))
const lines = computed(() => shown.value.map(({ text, comma, is }) => ({ text: text + comma, is })))
const fieldAt = (i: number) => {
  const { field, is } = shown.value[i]
  return is !== 'was' && field !== null && props.numbers.includes(field) ? field : null
}

const MOST_BYTES = 4096
const bytes = computed(() => (view.value === 'bytes' ? bytesOf(props.message) : new Uint8Array()))
</script>

<template>
  <SectionCard
    title="Value"
    flush
    class="topic-value"
  >
    <template #actions>
      <time
        class="topic-value__dim"
        :datetime="message.at"
        :title="formatDate(message.at, 'DD.MM.YYYY HH:mm:ss.SSS')"
      >{{ formatDate(message.at, 'HH:mm:ss') }}</time>
      <CopyButton
        v-if="message.text"
        :text="message.text"
        label="Copy the value"
        icon-only
      />
    </template>
    <div class="topic-value__tools">
      <SegmentedControl
        v-model="view"
        :options="VIEWS"
        label="View"
        test-prefix="mqtt-view-"
      />
      <span
        v-if="view === 'diff'"
        class="topic-value__dim"
        data-test="mqtt-compared"
      >{{ compared }}</span>
      <AppButton
        v-if="view === 'diff' && isPicked"
        size="sm"
        data-test="mqtt-previous"
        @click="emit('previous')"
      >
        Back to the previous
      </AppButton>
    </div>
    <p
      v-if="!message.size"
      class="topic-value__none"
    >
      The content is empty.
    </p>
    <CodeSnippet
      v-else-if="view === 'bytes'"
      :code="hexDump(bytes.subarray(0, MOST_BYTES))"
      max-height="24rem"
      class="topic-value__bytes"
      data-test="mqtt-value-bytes"
    />
    <DiffLines
      v-else
      :lines="lines"
      label="Value"
      :words="['Before:', 'Now:']"
    >
      <template #default="{ index }">
        <AppButton
          v-if="fieldAt(index) !== null"
          size="sm"
          icon="chart"
          :pressed="fieldAt(index) === charted"
          :aria-label="`Chart ${fieldAt(index) || 'the value'}`"
          data-test="mqtt-chart-it"
          @click="emit('chart', fieldAt(index)!)"
        >
          Chart
        </AppButton>
      </template>
    </DiffLines>
    <div
      v-if="view !== 'bytes' && shown.length < all.length"
      class="topic-value__more"
    >
      <AppButton @click="isWhole = true">
        Show all {{ all.length.toLocaleString('en-US') }} lines
      </AppButton>
    </div>
    <p
      v-if="message.truncated"
      class="topic-value__none"
    >
      Only the beginning is kept, the whole has {{ formatFileSize(message.size) }}. Who listens got all of it.
    </p>
    <p
      v-else-if="view === 'bytes' && bytes.length > MOST_BYTES"
      class="topic-value__none"
    >
      The first {{ MOST_BYTES.toLocaleString('en-US') }} of {{ bytes.length.toLocaleString('en-US') }} bytes.
    </p>
  </SectionCard>
</template>

<style lang="scss" scoped>
.topic-value__tools {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 12px;
  align-items: center;
  padding: 8px 14px;
  border-bottom: 1px solid var(--edge);
}

.topic-value__dim,
.topic-value__none {
  color: var(--text-3);
  font-size: 12.5px;
}

.topic-value__none,
.topic-value__more {
  padding: 10px 14px;
}

.topic-value__bytes {
  margin: 10px 14px;
}
</style>
