<script lang="ts" setup>
import { AppButton, IconSvg } from '@/shared/ui'
import type { FactRow } from '../../lib/sms-fact-rows'
import { SmsCopyButton } from '../sms-copy-button'

type Props = {
  rows: FactRow[]
}

defineProps<Props>()
</script>

<template>
  <section
    class="sms-facts"
    aria-label="What we know about this SMS"
  >
    <div class="sms-facts__grid">
      <div
        v-for="row in rows"
        :key="row.key"
        class="sms-facts__item"
        :data-test="`sms-fact-${row.key}`"
      >
        <h3 class="sms-facts__title">
          {{ row.title }}
        </h3>
        <div class="sms-facts__value">
          <template v-if="row.warn">
            <IconSvg
              name="alert"
              size="md"
              class="sms-facts__alert"
            /><span class="sr-only">Warning:</span>
          </template>
          <span :class="{ 'sms-facts__mono': row.copy }">{{ row.value }}</span>
          <SmsCopyButton
            v-if="row.copy"
            :text="row.copy"
            :what="`the code ${row.copy}`"
          />
          <!-- Only on a click, and the page it opens learns nothing of us. -->
          <AppButton
            v-if="row.open"
            icon="external"
            :href="row.open"
            :title="row.open"
            :aria-label="`Open ${row.open} in a new tab`"
            target="_blank"
            rel="noopener noreferrer nofollow"
          >
            Open
          </AppButton>
        </div>
        <div class="sms-facts__text">
          <component
            :is="typeof piece === 'string' ? 'span' : 'code'"
            v-for="(piece, i) in row.text"
            :key="i"
          >
            {{ typeof piece === 'string' ? piece : piece.code }}
          </component>
        </div>
      </div>
    </div>
  </section>
</template>

<style lang="scss" scoped>
.sms-facts {
  container-type: inline-size;
}

.sms-facts__grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
  gap: 8px;
}

.sms-facts__item {
  min-width: 0;
  padding: 10px 14px;
  border: 1px solid var(--edge);
  border-radius: 8px;
  background: var(--card);
  color: var(--text-2);
  font-size: 12.5px;
  line-height: 1.45;
}

.sms-facts__title {
  color: var(--text-3);
  font-size: 12px;
  font-weight: 400;
}

.sms-facts__value {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 2px 6px;
  min-height: 28px;
  color: var(--text);
  font-size: 15px;
  font-weight: 600;
}

.sms-facts__alert {
  color: var(--warn);
}

.sms-facts__mono,
.sms-facts__text code {
  @apply font-mono;

  font-variant-ligatures: none;
}

.sms-facts__mono {
  font-size: 14px;
}

.sms-facts__text {
  overflow-wrap: anywhere;

  code {
    color: var(--text);
    white-space: pre-wrap;
  }
}

@container (max-width: 400px) {
  .sms-facts__grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
