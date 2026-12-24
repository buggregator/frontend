<script lang="ts" setup>
import { computed } from 'vue'
import { IconSvg, SectionCard } from '@/shared/ui'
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

// Each paid part has its own shade.
const pieces = computed(() => {
  let part = 1
  return textPieces(props.message, props.facts, props.cuts).map((piece) => {
    if (piece.kind === 'part') part = piece.number
    return { ...piece, part }
  })
})
const hasParts = computed(() => props.facts.count.parts > 1)
const hasCuts = computed(() => pieces.value.some((piece) => piece.kind === 'cut'))
const foreign = computed(() => (marksForeign(props.facts) ? props.facts.count.foreign : []))
const hasLegend = computed(() => hasCuts.value || hasParts.value || foreign.value.length > 0)
const shade = (part: number) =>
  hasParts.value && `sms-text__part sms-text__part--${part % 2 ? 'odd' : 'even'}`
</script>

<template>
  <SectionCard title="Text">
    <template #actions>
      <SmsCopyButton
        v-if="message"
        :text="message"
        what="the text"
      />
    </template>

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
    ><template v-for="(piece, i) in pieces" :key="i"><span v-if="piece.kind === 'cut'" class="sms-text__cut"><IconSvg name="cut" size="xs" /><span class="sr-only">The notification ends about here on </span>{{ piece.phone }}</span><span v-else-if="piece.kind === 'part'" class="sms-text__start sr-only">part {{ piece.number }}</span><span v-else :class="shade(piece.part)"><span v-if="piece.mark" :class="`sms-text__mark sms-text__mark--${piece.mark}`">{{ piece.text }}</span><template v-else>{{ piece.text }}</template></span></template></div>
    <!-- eslint-enable -->

    <ul
      v-if="hasLegend"
      class="sms-text__legend"
    >
      <li v-if="hasParts">
        Each shade is one part, as the network sends it.
      </li>
      <li v-if="hasCuts">
        <span class="sms-text__cut"><IconSvg
          name="cut"
          size="xs"
        /></span>
        the notification ends about here, it depends on the phone and the letter size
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
  </SectionCard>
</template>

<style lang="scss" scoped>
.sms-text__none {
  color: var(--text-2);
  font-size: 14px;
}

.sms-text__body {
  color: var(--text);
  font-size: 14px;
  line-height: 1.8;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}

.sms-text__part {
  padding: 2px 0;
  box-decoration-break: clone;
}

.sms-text__part--odd {
  background: var(--info-bg);
}

.sms-text__part--even {
  background: var(--field-hover);
}

.sms-text__mark--code {
  border-radius: 3px;
  background: var(--chosen);
  box-shadow: 0 0 0 1px var(--on-chosen);
  color: var(--on-chosen);
  font-weight: 600;
}

.sms-text__mark--link {
  text-decoration: underline;
  text-underline-offset: 3px;
}

.sms-text__mark--foreign {
  border-radius: 3px;
  background: var(--warn-bg);
  box-shadow: 0 0 0 1px var(--warn);
  color: var(--warn);
  font-weight: 600;
}

.sms-text__mark--unfilled {
  border-radius: 3px;
  background: var(--err-bg);
  box-shadow: 0 0 0 1px var(--err);
  color: var(--err);
  font-weight: 600;
}

.sms-text__mark--sample {
  margin-right: 3px;
  padding: 0 3px;
  white-space: pre;
}

.sms-text__cut {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  margin: 0 3px;
  padding: 0 5px;
  border: 1px dashed var(--text-3);
  border-radius: 3px;
  color: var(--text-2);
  font-size: 11px;
  font-weight: 500;
  line-height: 15px;
  vertical-align: 1px;
  white-space: nowrap;
}

// Copying the shown text by hand takes the SMS, not our notes.
.sms-text__cut,
.sms-text__start {
  user-select: none;
}

.sms-text__legend {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 14px;
  margin-top: 8px;
  color: var(--text-2);
  font-size: 12.5px;

  .sms-text__cut {
    margin: 0 3px 0 0;
  }
}
</style>
