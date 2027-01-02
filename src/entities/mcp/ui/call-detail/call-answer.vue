<script lang="ts" setup>
import { computed } from 'vue'
import { useFormats } from '@/shared/lib/formats'
import { AppButton, CodeSnippet, CopyButton, JsonTreeView, SectionCard } from '@/shared/ui'
import { answerFacts, jsonOf } from '../../lib/answer-facts'
import type { McpAnswer, McpClient } from '../../types'

// What came back: a tree where it is JSON, the text as it is where not, and
// plainly how much of it is here.
type Props = {
  title?: string
  answer: McpAnswer | null
  client: McpClient | null
  // Still at work: no answer is no surprise.
  isOpen: boolean
  isSaving?: boolean
}
const props = withDefaults(defineProps<Props>(), { title: 'Answer' })
const emit = defineEmits<{ download: [] }>()

const { formatFileSize } = useFormats()

const text = computed(() => props.answer?.text ?? '')
const json = computed(() => (text.value ? jsonOf(text.value) : (props.answer?.structured ?? undefined)))
const facts = computed(() => props.answer && answerFacts(props.answer, props.client))
// Pictures, sounds and links: their kind and size, they are not stored.
const others = computed(() =>
  (props.answer?.blocks ?? []).filter(({ type }) => type !== 'text')
)
const copied = computed(() =>
  text.value || (json.value === undefined ? '' : JSON.stringify(json.value, null, 2))
)
</script>

<template>
  <SectionCard
    :title="title"
    flush
  >
    <template
      v-if="copied && !facts?.isCut"
      #actions
    >
      <CopyButton
        :text="copied"
        label="Copy the answer"
        icon-only
      />
    </template>
    <div
      v-if="json !== undefined"
      class="call-answer__scroll"
    >
      <JsonTreeView :value="json" />
    </div>
    <CodeSnippet
      v-else-if="text"
      :code="text"
      :copyable="false"
      max-height="26rem"
      wrap
    />
    <p
      v-else-if="!others.length"
      class="call-answer__note"
    >
      {{ isOpen ? 'No answer yet.' : answer ? 'An empty answer.' : 'No answer.' }}
    </p>

    <ul
      v-if="others.length"
      class="call-answer__note"
      aria-label="Other parts of the answer"
    >
      <li
        v-for="(block, i) in others"
        :key="i"
      >
        {{ block.type }}, {{ formatFileSize(block.size) }}
      </li>
    </ul>
    <div
      v-if="answer && facts && (answer.chars || answer.twice)"
      class="call-answer__note"
    >
      <p v-if="answer.chars">
        {{ facts.length }}
      </p>
      <p v-if="facts.kept">
        {{ facts.kept }}
      </p>
      <p v-if="facts.cut">
        {{ facts.cut }}
      </p>
      <p v-if="answer.twice">
        The server sent it twice: as text and as a structure.
      </p>
      <AppButton
        v-if="facts.isCut"
        icon="download"
        class="call-answer__download"
        :busy="isSaving"
        data-test="mcp-answer-download"
        @click="emit('download')"
      >
        {{ answer.truncated ? 'Download what is kept' : 'Download the whole answer' }}
      </AppButton>
    </div>
  </SectionCard>
</template>

<style lang="scss" scoped>
.call-answer__scroll {
  max-height: 26rem;
  overflow: auto;
}

.call-answer__note {
  padding: 8px 14px 10px;
  color: var(--text-3);
  font-size: 12.5px;
}

.call-answer__download {
  margin-top: 8px;
}
</style>
