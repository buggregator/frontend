<script lang="ts" setup>
import { storeToRefs } from 'pinia'
import { computed } from 'vue'
import { messagePieces, paragraphsOf } from '../../lib/message-text/message-pieces'
import { findHit, fromHit } from '../../lib/message-text/search-hit'
import { useEventsStore } from '../../stores'
import { HighlightText } from '../highlight-text'

// The text of a mail or an SMS on a card: paragraphs, the code and the links
// marked. While the feed is searched it starts near the first hit.
type Props = {
  text: string
  code?: string
  // One run without paragraphs, for a folded card.
  flat?: boolean
}

const props = withDefaults(defineProps<Props>(), { code: '', flat: false })
const { searchQuery } = storeToRefs(useEventsStore())

const source = computed(() => (props.flat ? props.text.replace(/\s+/g, ' ').trim() : props.text))
const paragraphs = computed(() =>
  paragraphsOf(fromHit(source.value, findHit(source.value, searchQuery.value))).map((text) => {
    // A hit may lie across a mark: such a paragraph has the hit alone.
    const hit = findHit(text, searchQuery.value)?.text ?? ''
    return { hit, pieces: hit ? [{ text }] : messagePieces(text, props.code) }
  })
)
</script>

<template>
  <component
    :is="flat ? 'span' : 'p'"
    v-for="({ hit, pieces }, i) in paragraphs"
    :key="i"
    :class="{ 'message-text': !flat }"
  >
    <template
      v-for="(piece, n) in pieces"
      :key="n"
    >
      <span
        v-if="piece.mark"
        :class="`message-text__${piece.mark}`"
      >{{ piece.text }}</span>
      <HighlightText
        v-else
        :text="piece.text"
        :query="hit"
      />
    </template>
  </component>
</template>

<style lang="scss" scoped>
.message-text {
  overflow-wrap: anywhere;
  white-space: pre-line;

  & + & {
    margin-top: 7px;
  }
}

.message-text__link {
  color: var(--message-link, var(--link));
  text-decoration: var(--message-link-line, none);
  text-decoration-thickness: 1px;
  text-underline-offset: 3px;
}

.message-text__code {
  @apply font-mono;

  padding: 1px 5px;
  border-radius: 4px;
  background: color-mix(in srgb, var(--text) 13%, transparent);
  color: var(--text);
  font-size: 0.96em;
  font-weight: 500;
}
</style>
