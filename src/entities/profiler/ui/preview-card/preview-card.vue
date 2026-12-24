<script lang="ts" setup>
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import type { NormalizedEvent } from '@/shared/types'
import { RouteName } from '@/shared/types'
import { AppButton, PreviewCard } from '@/shared/ui'
import { profileTraits, provideProfileTraits } from '../../lib/profile-traits'
import { useProfilerCompare } from '../../lib/use-profiler-compare'
import type { Profiler } from '../../types'
import { StatBoard } from '../../ui'

type Props = {
  event: NormalizedEvent<Profiler>
}

const props = defineProps<Props>()
const router = useRouter()
const eventLink = computed(() => `/profiler/${props.event.id}`)
provideProfileTraits(computed(() => profileTraits(props.event.payload)))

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
  <PreviewCard :event="event">
    <RouterLink
      :to="eventLink"
      class="profiler-body"
    >
      <StatBoard :cost="event.payload.peaks" />
    </RouterLink>

    <div class="profiler-actions">
      <AppButton
        size="sm"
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
.profiler-body {
  @apply block rounded overflow-hidden;
  @apply border border-gray-200 dark:border-gray-700;
}

.profiler-actions {
  @apply flex items-center gap-2 mt-2;
}

</style>
