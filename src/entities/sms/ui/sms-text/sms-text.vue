<script lang="ts" setup>
import { computed } from 'vue'
import { EventDetailSection, IconSvg } from '@/shared/ui'
import type { SmsFacts } from '../../lib/sms-facts'
import { invisibleName } from '../../lib/sms-parts'
import type { TextCuts } from '../../lib/text-cut'
import { marksForeign, textPieces } from '../../lib/text-pieces'
import { SmsCopyButton } from '../sms-copy-button'

type Props = {
  message: string
  facts: SmsFacts
  cuts: TextCuts
}

const props = defineProps<Props>()

const pieces = computed(() => textPieces(props.message, props.facts, props.cuts))
const has = (kind: 'cut' | 'part') => pieces.value.some((piece) => piece.kind === kind)
const foreign = computed(() => (marksForeign(props.facts) ? props.facts.count.foreign : []))
const hasLegend = computed(() => has('cut') || has('part') || foreign.value.length > 0)
</script>

<template>
  <EventDetailSection
    title="Text"
    class="sms-text"
  >
    <template #actions>
      <SmsCopyButton
        v-if="message"
        :text="message"
        what="the text"
      />
    </template>

    <div class="sms-text__box">
      <p
        v-if="!message"
        class="sms-text__none"
      >
        The request has no text.
      </p>
      <!-- One line on purpose: every space here would be a space of the SMS. -->
      <!-- eslint-disable vue/singleline-html-element-content-newline, vue/multiline-html-element-content-newline, vue/html-indent, vue/max-attributes-per-line -->
      <!-- prettier-ignore -->
      <div
        v-else
        class="sms-text__body"
        data-test="sms-text"
      ><template v-for="(piece, i) in pieces" :key="i"><span v-if="piece.kind === 'cut'" class="sms-text__note sms-text__note--cut"><IconSvg name="cut" size="xs" /><span class="sr-only">The notification ends about here on </span>{{ piece.phone }}</span><span v-else-if="piece.kind === 'part'" class="sms-text__note">part {{ piece.number }}</span><span v-else-if="piece.mark" :class="`sms-text__mark sms-text__mark--${piece.mark}`">{{ piece.text }}</span><template v-else>{{ piece.text }}</template></template></div>
      <!-- eslint-enable -->

      <ul v-if="hasLegend" class="sms-text__legend">
        <li v-if="has('cut')">
          <span class="sms-text__note sms-text__note--cut"><IconSvg name="cut" size="xs" /></span>
          the notification ends about here, it depends on the phone and the letter size
        </li>
        <li v-if="has('part')">
          <span class="sms-text__note">part 2</span>
          a new paid part starts
        </li>
        <li v-if="foreign.length">
          <span
            v-for="character in foreign"
            :key="character"
            class="sms-text__mark sms-text__mark--foreign sms-text__mark--sample"
            >{{ invisibleName(character) ?? character }}</span>
          {{ foreign.length === 1 ? 'makes' : 'make' }} the SMS Unicode
        </li>
      </ul>
    </div>
  </EventDetailSection>
</template>

<style lang="scss" scoped>
@use '../sms-tokens' as sms;

.sms-text {
  @include sms.tokens;
}

.sms-text__box {
  border: 1px solid var(--sms-line);
  border-radius: 8px;
  background: var(--sms-card);
}

.sms-text__none {
  padding: 14px;
  color: var(--sms-muted);
  font-size: 14px;
}

.sms-text__body {
  padding: 14px;
  color: var(--sms-text);
  font:
    14px/1.95 'JetBrains Mono Variable',
    monospace;
  font-variant-ligatures: none;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}

.sms-text__mark {
  margin: 0 -2px;
  padding: 1px 2px;
  border-radius: 3px;
}

.sms-text__mark--code {
  background: var(--sms-accent-bg);
  color: var(--sms-accent-text);
  font-weight: 600;
}

.sms-text__mark--link {
  color: var(--sms-accent-text);
  text-decoration: underline;
  text-underline-offset: 3px;
}

.sms-text__mark--foreign {
  background: var(--sms-warn-bg);
  box-shadow: 0 0 0 1px var(--sms-warn);
  color: var(--sms-warn);
  font-weight: 600;
}

.sms-text__mark--unfilled {
  background: var(--sms-err-bg);
  box-shadow: 0 0 0 1px var(--sms-err);
  color: var(--sms-err);
  font-weight: 600;
}

.sms-text__mark--sample {
  margin: 0 3px 0 0;
  white-space: pre;
}

.sms-text__note {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  margin: 0 3px;
  padding: 0 5px;
  border: 1px solid transparent;
  border-radius: 3px;
  background: var(--sms-soft);
  color: var(--sms-text);
  font:
    500 11px/16px 'DM Sans Variable',
    sans-serif;
  vertical-align: 1px;
  white-space: nowrap;
  // Copying the shown text by hand takes the SMS, not our notes.
  user-select: none;
}

.sms-text__note--cut {
  border: 1px dashed rgb(var(--gray-500));
  background: none;
}

.sms-text__legend {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 14px;
  padding: 8px 14px;
  border-top: 1px solid var(--sms-line);
  color: var(--sms-muted);
  font-size: 12px;

  .sms-text__note {
    margin: 0 3px 0 0;
  }
}
</style>
