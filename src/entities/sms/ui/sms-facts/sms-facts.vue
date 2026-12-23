<script lang="ts" setup>
import { IconSvg } from '@/shared/ui'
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
          <a
            v-if="row.open"
            class="sms-facts__open"
            :href="row.open"
            :title="row.open"
            :aria-label="`Open ${row.open} in a new tab`"
            target="_blank"
            rel="noopener noreferrer nofollow"
          >
            <IconSvg
              name="external"
              size="xs"
            />Open
          </a>
        </div>
        <div class="sms-facts__text">
          <span
            v-if="row.bars"
            class="sms-facts__bars"
            aria-hidden="true"
          >
            <span
              v-for="(fill, i) in row.bars"
              :key="i"
              class="sms-facts__bar"
              :style="{ '--fill': `${Math.round(fill * 100)}%` }"
            />
          </span>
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
@use '../sms-tokens' as sms;

.sms-facts {
  @include sms.tokens;

  container-type: inline-size;
}

.sms-facts__grid {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 1px;
  overflow: hidden;
  border: 1px solid var(--sms-line);
  border-radius: 8px;
  background: var(--sms-card);
}

.sms-facts__item {
  min-width: 0;
  padding: 10px 14px;
  // The line between items: drawn outside, the box cuts the outer ones.
  box-shadow: 0 0 0 1px var(--sms-line);
  color: var(--sms-muted);
  font-size: 12.5px;
  line-height: 1.4;
}

.sms-facts__title {
  font-size: 12px;
  font-weight: 400;
}

.sms-facts__value {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  min-height: 24px;
  color: var(--sms-strong);
  font-size: 15px;
  font-weight: 600;
}

.sms-facts__alert {
  color: var(--sms-warn);
}

.sms-facts__mono,
.sms-facts__text code {
  font-family: 'JetBrains Mono Variable', monospace;
  font-variant-ligatures: none;
}

.sms-facts__mono {
  font-size: 14px;
}

.sms-facts__text {
  overflow-wrap: anywhere;

  code {
    color: var(--sms-text);
    white-space: pre-wrap;
  }
}

.sms-facts__open {
  @include sms.button;
}

.sms-facts__bars {
  display: flex;
  gap: 3px;
  max-width: 200px;
  margin: 3px 0 4px;
}

.sms-facts__bar {
  flex: 1;
  height: 6px;
  border-radius: 2px;
  background: linear-gradient(var(--sms-accent) 0 0) no-repeat 0 / var(--fill) 100% var(--sms-soft);
}

@container (max-width: 960px) {
  .sms-facts__grid {
    grid-template-columns: repeat(6, minmax(0, 1fr));
  }

  .sms-facts__item {
    grid-column: span 2;
  }

  // The second line has two items: they share it.
  .sms-facts__item:nth-child(n + 4) {
    grid-column: span 3;
  }
}

@media (max-width: 767px) {
  .sms-facts__grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .sms-facts__item,
  .sms-facts__item:nth-child(n + 4) {
    display: grid;
    grid-column: auto;
    grid-template-columns: 78px minmax(0, 1fr);
    gap: 0 12px;
  }

  .sms-facts__title {
    grid-row: 1 / 3;
    padding-top: 3px;
  }
}
</style>
