<script lang="ts" setup>
import { computed } from 'vue'
import { SectionCard } from '@/shared/ui'
import MomentList from './moment-list.vue'
import { around, type Moment } from './moments'

// Beside an event: what the request did right before it and after it.
const props = defineProps<{ moments: Moment[]; id: string; before: string }>()
const near = computed(() => around(props.moments, props.id))
</script>

<template>
  <SectionCard :title="near.before.length ? before : 'After it'">
    <p
      v-if="near.earlier"
      class="moments-card__more"
    >
      {{ near.earlier }} more before, see Overview
    </p>
    <MomentList
      :moments="[...near.before, ...(near.now ? [near.now] : []), ...near.after]"
      :current-id="id"
    />
    <p
      v-if="near.later"
      class="moments-card__more"
    >
      {{ near.later }} more after, see Overview
    </p>
  </SectionCard>
</template>

<style scoped>
.moments-card__more {
  padding: 2px 6px;
  color: var(--text-2);
  font-size: 12px;
}
</style>
