<script lang="ts" setup>
import { useTitle } from '@vueuse/core'
import { useRouter } from 'vue-router'
import { PageFrame } from '@/widgets/ui'
import { ProfileCompare, useProfilerCompare } from '@/entities/profiler'
import { RouteName } from '@/shared/types'
import { IconSvg } from '@/shared/ui'

const router = useRouter()
const { compareBase, compareTarget, isReady, reset } = useProfilerCompare()

useTitle('Profile Comparison | Buggregator')

const onClear = () => {
  reset()
  router.push({ name: RouteName.EventList, params: { type: 'profiler' } })
}

// Redirect if no comparison selected
if (!isReady.value) {
  router.push({ name: RouteName.EventList, params: { type: 'profiler' } })
}

const crumbs = [{ label: 'Profiler', to: { name: RouteName.EventList, params: { type: 'profiler' } } }]
</script>

<template>
  <PageFrame title="Comparison" heading="Profile comparison" :crumbs="crumbs">
    <template #controls>
      <button
        class="action-btn action-btn--danger"
        title="Clear comparison"
        @click="onClear"
      >
        <IconSvg
          name="times"
          class="action-btn__icon"
        />
        <span class="action-btn__text">Clear</span>
      </button>
    </template>

    <ProfileCompare
      v-if="isReady"
      :base-id="compareBase!"
      :compare-id="compareTarget!"
    />
  </PageFrame>
</template>

