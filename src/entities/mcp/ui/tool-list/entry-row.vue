<script lang="ts" setup>
import type { RouteLocationRaw } from 'vue-router'
import { countOf } from '@/shared/lib/formats/count-text'
import { PlainTag } from '@/shared/ui/plain-tag'
import type { ListEntry } from '../../lib/list-entry'
import { tokensText } from '../../lib/tool-words'

// A tool, a resource or a prompt in the list: how often agents call it and
// what its description costs the model. `share`: of the longest one here.
defineProps<{ entry: ListEntry; to: RouteLocationRaw; share: number; selected?: boolean }>()
</script>

<template>
  <RouterLink
    :to="to"
    class="entry-row"
    :class="{ 'entry-row--on': selected }"
    :aria-current="selected ? 'true' : undefined"
    :data-tool="entry.id"
  >
    <span class="entry-row__top">
      <span class="entry-row__name">{{ entry.id }}</span>
      <PlainTag
        v-if="entry.mark"
        :tone="entry.mark.tone"
      >
        {{ entry.mark.text }}
      </PlainTag>
    </span>
    <span class="entry-row__sub">
      <span>{{ entry.calls ? countOf(entry.calls, 'call') : 'never called' }}</span>
      <span
        v-if="entry.failed"
        class="entry-row__failed"
      >{{ entry.failed }} failed</span>
      <span class="entry-row__cost">
        {{ tokensText(entry.tokens) }}
        <span
          class="entry-row__bar"
          aria-hidden="true"
        ><span :style="{ width: `${share * 100}%` }" /></span>
      </span>
    </span>
  </RouterLink>
</template>

<style lang="scss" scoped>
@use 'src/shared/ui/rule-kit/list-row' as *;

.entry-row {
  @include row;
  @include row-chosen('entry-row');
}

.entry-row__top {
  @include row-top;
}

.entry-row__name {
  @include row-name;
}

.entry-row__sub {
  @include row-sub;
}

.entry-row__failed {
  color: var(--err);
}

.entry-row__cost {
  display: flex;
  gap: 8px;
  align-items: center;
  margin-left: auto;
  font-variant-numeric: tabular-nums;
}

.entry-row__bar {
  width: 48px;
  height: 4px;
  overflow: hidden;
  border-radius: 2px;
  background: var(--field);

  span {
    display: block;
    height: 100%;
    background: var(--link);
  }
}
</style>
