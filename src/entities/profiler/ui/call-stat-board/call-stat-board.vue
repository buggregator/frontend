<script lang="ts" setup>
import { computed } from 'vue'
import { FactLine, SectionCard } from '@/shared/ui'
import { costFacts } from '../../lib/profile-facts'
import { useProfileTraits } from '../../lib/profile-traits'
import type { StatBoardCost } from '../../types'

// What one function cost, with all it called.
type Props = {
  cost: StatBoardCost
  title: string
  // Its part of the whole profile, «57%».
  share?: string
}

const props = withDefaults(defineProps<Props>(), { share: '' })
const traits = useProfileTraits()
const facts = computed(() => costFacts(props.cost, traits.value))
</script>

<template>
  <SectionCard>
    <h3 class="call-stat-board__title">
      {{ title }}
    </h3>
    <FactLine :facts="facts">
      <span v-if="share">{{ share }} of the profile</span>
      <slot />
    </FactLine>
  </SectionCard>
</template>

<style lang="scss" scoped>
.call-stat-board__title {
  @apply font-mono;

  margin-bottom: 4px;
  font-size: 13px;
  font-weight: 600;
  overflow-wrap: anywhere;
}
</style>
