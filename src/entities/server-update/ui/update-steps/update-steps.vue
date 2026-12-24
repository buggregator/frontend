<script lang="ts" setup>
import { IconSvg } from '@/shared/ui'
import type { StepState, StepView } from '../../lib/update-view'

defineProps<{ steps: StepView[] }>()

// Read after the step name, so the state is never told by colour alone.
const SR_STATE: Record<StepState, string> = {
  waiting: 'waiting',
  now: 'in progress',
  done: 'done',
  failed: 'failed'
}
</script>

<template>
  <ol
    class="update-steps"
    aria-label="Update steps"
  >
    <li
      v-for="step in steps"
      :key="step.id"
      class="update-steps__step"
      :class="`update-steps__step--${step.state}`"
      :data-step="step.id"
      :data-state="step.state"
    >
      <span
        class="update-steps__mark"
        aria-hidden="true"
      >
        <IconSvg
          v-if="step.state === 'done'"
          name="check"
          class="update-steps__mark-icon"
        />
        <IconSvg
          v-else-if="step.state === 'failed'"
          name="error"
          class="update-steps__mark-icon"
        />
      </span>
      <span>{{ step.label }}<span class="sr-only">: {{ SR_STATE[step.state] }}</span></span>
      <span class="update-steps__aux">{{ step.aux }}</span>
    </li>
  </ol>
</template>

<style lang="scss" scoped>
.update-steps {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.update-steps__step {
  display: grid;
  grid-template-columns: 16px minmax(0, 1fr) auto;
  align-items: center;
  gap: 9px;
  color: var(--text-3);
  font-size: 13px;
}

.update-steps__mark {
  display: grid;
  place-items: center;
  width: 16px;
  height: 16px;
  border: 1.5px solid var(--line);
  border-radius: 50%;
}

.update-steps__mark-icon {
  width: 10px;
  height: 10px;
}

.update-steps__step--done {
  color: var(--text);

  .update-steps__mark {
    border-color: var(--ok);
    color: var(--ok);
  }
}

.update-steps__step--now {
  color: var(--text);
  font-weight: 500;

  .update-steps__mark {
    border-color: var(--link);
    border-top-color: transparent;
    animation: update-steps-spin 0.9s linear infinite;
  }
}

.update-steps__step--failed {
  color: var(--err);
  font-weight: 500;

  // The error icon has a ring of its own.
  .update-steps__mark {
    border: 0;
  }

  .update-steps__mark-icon {
    width: 100%;
    height: 100%;
  }
}

.update-steps__aux {
  @apply font-mono;

  color: var(--text-3);
  font-size: 12px;
  font-weight: 400;
  text-align: right;
}

@keyframes update-steps-spin {
  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .update-steps__step--now .update-steps__mark {
    animation: none;
  }
}
</style>
