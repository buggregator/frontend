<script lang="ts" setup>
import { computed, ref, useId } from 'vue'
import { AppButton, IconSvg } from '@/shared/ui'
import { DiffLines } from '@/shared/ui/diff-lines'
import { startedText } from '../../lib/call-words'
import { findingOther, findingProof } from '../../lib/finding-links'
import { findingFix, findingWords } from '../../lib/finding-words'
import type { McpFinding } from '../../types'

// One problem: what is wrong, how we know, and the way to its proof.
type Props = {
  finding: McpFinding
  // It is on its way to be hidden, or back.
  busy?: boolean
}
const props = defineProps<Props>()
const emit = defineEmits<{ mute: [muted: boolean] }>()

const words = computed(() => findingWords(props.finding))
const proof = computed(() => findingProof(props.finding))
const other = computed(() => findingOther(props.finding))
const fix = computed(() => findingFix(props.finding))
const hasFix = ref(false)
const titleId = useId()
</script>

<template>
  <section
    class="finding-card"
    :aria-labelledby="titleId"
    :data-finding="finding.key"
  >
    <div class="finding-card__main">
      <IconSvg
        :name="words.icon"
        size="md"
        class="finding-card__icon"
        :class="`finding-card__icon--${finding.level}`"
      />
      <div class="finding-card__say">
        <h3 :id="titleId">
          {{ words.title }}
        </h3>
        <p v-if="words.text">
          {{ words.text }}
        </p>
        <code v-if="words.said">{{ words.said }}</code>
        <p
          v-if="words.proof"
          class="finding-card__dim"
        >
          How we know: {{ words.proof }}
        </p>
        <p
          v-if="finding.last_at"
          class="finding-card__dim"
        >
          {{ finding.server.name }}, last seen {{ startedText(finding.last_at) }}
        </p>
      </div>
      <div class="finding-card__does">
        <AppButton
          v-if="fix.length"
          icon="edit"
          :aria-expanded="hasFix"
          data-test="finding-fix"
          @click="hasFix = !hasFix"
        >
          {{ hasFix ? 'Hide the fix' : 'Show the fix' }}
        </AppButton>
        <AppButton
          icon="arrow-right"
          :to="proof.to"
          data-test="finding-open"
        >
          {{ proof.label }}
        </AppButton>
        <AppButton
          v-if="other"
          :to="other.to"
          data-test="finding-other"
        >
          {{ other.label }}
        </AppButton>
        <AppButton
          variant="quiet"
          :busy="busy"
          data-test="finding-mute"
          @click="emit('mute', !finding.muted)"
        >
          {{ finding.muted ? 'Show again' : 'Hide' }}
        </AppButton>
      </div>
    </div>
    <div
      v-if="hasFix && fix.length"
      class="finding-card__fix"
    >
      <p>Tell the model in the schema what works. If only a few values are right, list them all under «enum» instead.</p>
      <DiffLines
        :lines="fix"
        label="The schema of the argument"
      />
    </div>
  </section>
</template>

<style lang="scss" scoped>
.finding-card {
  min-width: 0;
  overflow: hidden;
  border: 1px solid var(--edge);
  border-radius: var(--card-r);
  background: var(--card);
  container-type: inline-size;
}

.finding-card__main {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  gap: 4px 12px;
  padding: 12px 14px;

  @container (max-width: 640px) {
    grid-template-columns: auto minmax(0, 1fr);
  }
}

.finding-card__icon {
  margin-top: 1px;
  color: var(--info);
}

.finding-card__icon--err {
  color: var(--err);
}

.finding-card__icon--warn {
  color: var(--warn);
}

.finding-card__say {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
  color: var(--text-2);
  line-height: 1.5;
  overflow-wrap: anywhere;

  h3 {
    color: var(--text);
    font-size: 14px;
    font-weight: 600;
  }

  code {
    @apply font-mono;

    max-height: 9rem;
    padding: 6px 10px;
    overflow: auto;
    border-radius: 6px;
    background: var(--code-bg);
    color: var(--code-text);
    font-size: 12px;
    white-space: pre-wrap;
  }
}

.finding-card__say .finding-card__dim {
  color: var(--text-3);
  font-size: 12.5px;
}

.finding-card__does {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  align-content: flex-start;
  justify-content: flex-end;
  gap: 6px;
  max-width: 300px;

  @container (max-width: 640px) {
    grid-column: 1 / -1;
    justify-content: flex-start;
    max-width: none;
    margin-top: 6px;
  }
}

.finding-card__fix {
  border-top: 1px solid var(--edge);

  p {
    padding: 8px 14px;
    color: var(--text-2);
    font-size: 12.5px;
  }
}
</style>
