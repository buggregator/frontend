<script lang="ts" setup>
import { computed, useId } from 'vue'
import { SMTP_STAGES, stageInfo, type SmtpStage } from '@/entities/smtp'
import { IconSvg } from '@/shared/ui'

// The steps of an SMTP session as a strip (#531, design A): the step picks
// where the rule answers, and each step says what the server knows by then.
// Native radios: arrows move, Tab leaves the group.
type Props = {
  modelValue: SmtpStage
  disabled?: boolean
}

const props = defineProps<Props>()
const emit = defineEmits<{ 'update:modelValue': [stage: SmtpStage] }>()

const name = `smtp-stage-${useId()}`
const hint = computed(() => stageInfo(props.modelValue).hint)
</script>

<template>
  <fieldset
    class="smtp-steps"
    :disabled="disabled"
    :aria-describedby="`${name}-hint`"
  >
    <legend class="smtp-steps__legend">
      At which step of the talk
    </legend>
    <p class="smtp-steps__pre">
      <code>CONNECT</code> <IconSvg
        name="arrow-right"
        size="xs"
      /> <code>EHLO</code> <IconSvg
        name="arrow-right"
        size="xs"
      /> then a rule can answer at:
    </p>
    <div class="smtp-steps__strip">
      <label
        v-for="stage in SMTP_STAGES"
        :key="stage.id"
        class="smtp-steps__step"
        :class="{ 'smtp-steps__step--on': stage.id === modelValue }"
        :data-test="`smtp-stage-${stage.id}`"
      >
        <input
          type="radio"
          class="smtp-steps__radio"
          :name="name"
          :value="stage.id"
          :checked="stage.id === modelValue"
          @change="emit('update:modelValue', stage.id)"
        >
        <span class="smtp-steps__label">
          <IconSvg
            v-if="stage.id === modelValue"
            name="check"
            size="xs"
          /> {{ stage.label }}
        </span>
        <span class="smtp-steps__knows">{{ stage.knows }}</span>
      </label>
    </div>
    <p
      :id="`${name}-hint`"
      class="smtp-steps__hint"
    >
      {{ hint }}
    </p>
  </fieldset>
</template>

<style lang="scss" scoped>
.smtp-steps {
  @apply flex flex-col gap-1.5 min-w-0;
}

.smtp-steps__legend {
  @apply mb-1.5 text-xs font-medium text-gray-600 dark:text-gray-300;
}

.smtp-steps__strip {
  @apply grid gap-1 p-1 rounded-lg bg-gray-100 dark:bg-gray-900;
  grid-template-columns: repeat(2, minmax(0, 1fr));

  @media (min-width: 640px) {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}

.smtp-steps__pre {
  @apply text-2xs text-gray-500 dark:text-gray-400;

  code {
    @apply font-mono;
  }
}

.smtp-steps__step {
  @apply relative flex flex-col gap-0.5 px-2.5 py-2 rounded-md cursor-pointer;
  @apply border border-transparent text-gray-700 dark:text-gray-200;
  @apply hover:bg-white/60 dark:hover:bg-white/5;

  &:has(.smtp-steps__radio:focus-visible) {
    @apply outline outline-2 outline-offset-1 outline-blue-600 dark:outline-blue-400;
  }

  fieldset:disabled & {
    @apply cursor-not-allowed opacity-60;
  }
}

.smtp-steps__step--on {
  @apply bg-blue-100 border-blue-600 text-blue-700;
  @apply dark:bg-blue-950 dark:border-blue-500 dark:text-blue-300;
}

.smtp-steps__radio {
  @apply sr-only;
}

.smtp-steps__label {
  @apply font-mono text-xs font-semibold;
}

.smtp-steps__knows {
  @apply text-2xs text-gray-600 dark:text-gray-400;

  .smtp-steps__step--on & {
    @apply text-blue-700 dark:text-blue-300;
  }
}

.smtp-steps__hint {
  @apply text-2xs text-gray-500 dark:text-gray-400;
}
</style>
