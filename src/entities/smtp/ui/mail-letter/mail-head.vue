<script lang="ts" setup>
import { HighlightText, ProjectAvatar } from '@/shared/ui'
import type { LetterPeople } from '../../lib/mail-letter'
import type { SmtpRejectInfo } from '../../lib/smtp-reject'

// The head of the sheet. The stamp is the beetle of the project the mail came
// to; a refused mail has a rubber mark in its place.
defineProps<{
  from: LetterPeople | null
  to: LetterPeople | null
  project: string
  reject: SmtpRejectInfo | null
}>()
</script>

<template>
  <div class="mail-head">
    <div class="mail-head__people">
      <p>
        <b class="mail-head__from"><HighlightText :text="from?.name ?? 'No sender'" /></b>
        {{ ' ' }}<HighlightText :text="from?.email ?? ''" />
      </p>
      <p v-if="to">
        to <span class="mail-head__to"><HighlightText :text="to.name" /></span>
        {{ ' ' }}<HighlightText :text="to.email" />
        <template v-if="to.more">
          +{{ to.more }}
        </template>
      </p>
    </div>

    <p
      v-if="reject"
      class="mail-head__mark"
      :class="`mail-head__mark--${reject.kind}`"
      data-test="mail-mark"
    >
      <b class="mail-head__word">{{ reject.mark.word }}</b>
      {{ ' ' }}<span class="mail-head__step">{{ reject.mark.step }}</span>
    </p>
    <span
      v-else
      role="img"
      :aria-label="`Project ${project}`"
      :title="`Project ${project}`"
    >
      <ProjectAvatar
        class="mail-head__stamp"
        :project-key="project"
        :size="24"
      />
    </span>
  </div>
</template>

<style lang="scss" scoped>
.mail-head {
  display: flex;
  justify-content: space-between;
  gap: 14px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--line);
  color: color-mix(in srgb, var(--text-2) 70%, var(--text-3));
  font-size: 12.5px;
  line-height: 20px;
}

.mail-head__people {
  min-width: 0;
  overflow-wrap: anywhere;
}

.mail-head__from {
  color: var(--text);
  font-size: 13.5px;
  font-weight: 600;
}

.mail-head__to {
  color: var(--text-2);
}

// The perforation: a grid of holes, whole in the middle.
.mail-head .mail-head__stamp {
  box-sizing: border-box;
  width: 36px;
  height: 42px;
  margin: 0 -2px -2px 0;
  padding: 9px 6px;
  border-radius: 0;
  background: var(--pa-tile);
  mask:
    linear-gradient(#000 0 0) center / calc(100% - 4px) calc(100% - 4px) no-repeat,
    radial-gradient(circle, transparent 1.6px, #000 1.9px) -3px -3px / 6px 6px;

  .dark & {
    --pa-tile: color-mix(in srgb, var(--pa-ink) 34%, rgb(var(--gray-900)));
  }
}

.mail-head__mark {
  display: grid;
  flex: none;
  align-self: flex-start;
  margin: 1px 2px 0 0;
  padding: 4px 9px;
  border: 2px solid currentcolor;
  border-radius: 4px;
  color: var(--err);
  text-align: center;
  transform: rotate(-4deg);

  // Small letters on a sheet lighter than the card.
  .dark & {
    color: color-mix(in srgb, var(--err) 75%, var(--text));
  }
}

.mail-head .mail-head__mark--partial {
  color: var(--warn);
}

.mail-head .mail-head__mark--dropped {
  @apply text-violet-700 dark:text-violet-300;
}

.mail-head__word {
  font-size: 12.5px;
  font-weight: 700;
  letter-spacing: 0.04em;
  line-height: 16px;
  text-transform: uppercase;
}

.mail-head__step {
  @apply font-mono;

  font-size: 11px;
  font-weight: 500;
  line-height: 14px;
}
</style>
