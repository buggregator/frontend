<script lang="ts" setup>
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import type { NormalizedEvent } from '@/shared/types'
import { RouteName } from '@/shared/types'
import { AppButton, FactLine, PreviewCard } from '@/shared/ui'
import { profileFacts, profileTitle } from '../../lib/profile-facts'
import { useProfilerCompare } from '../../lib/use-profiler-compare'
import type { Profiler } from '../../types'

type Props = {
  event: NormalizedEvent<Profiler>
}

const props = defineProps<Props>()
const router = useRouter()

const { compareBase, isSelecting, selectForCompare, reset: resetCompare } = useProfilerCompare()
const isSelected = computed(() => compareBase.value === props.event.id)

const onCompareClick = () => {
  selectForCompare(props.event.id)
  if (compareBase.value && compareBase.value !== props.event.id) {
    router.push({ name: RouteName.ProfilerCompare })
  }
}
</script>

<template>
  <PreviewCard
    :event="event"
    :title="profileTitle(event.payload)"
  >
    <FactLine
      class="profiler-card__facts"
      :facts="profileFacts(event.payload)"
    />

    <div class="profiler-card__actions">
      <AppButton
        size="sm"
        icon="layers"
        :pressed="isSelected || undefined"
        data-test="profiler-compare"
        @click.stop="onCompareClick"
      >
        {{ isSelected ? 'Base selected' : isSelecting ? 'Compare with this' : 'Compare' }}
      </AppButton>

      <AppButton
        v-if="isSelecting"
        size="sm"
        variant="quiet"
        @click.stop="resetCompare"
      >
        Cancel
      </AppButton>
    </div>
  </PreviewCard>
</template>

<style lang="scss" scoped>
.profiler-card__facts {
  margin-top: 5px;
}

.profiler-card__actions {
  display: flex;
  gap: 8px;
  margin-top: 8px;
}
</style>
