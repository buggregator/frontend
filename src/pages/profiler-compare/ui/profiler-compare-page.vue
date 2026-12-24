<script lang="ts" setup>
import { useTitle } from '@vueuse/core'
import { useRouter } from 'vue-router'
import { PageFrame } from '@/widgets/ui'
import { ProfileCompare, useProfilerCompare } from '@/entities/profiler'
import { RouteName } from '@/shared/types'
import { AppButton } from '@/shared/ui'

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
      <AppButton
        icon="times"
        variant="danger"
        title="Clear comparison"
        @click="onClear"
      >
        <span class="header-word">Clear</span>
      </AppButton>
    </template>

    <ProfileCompare
      v-if="isReady"
      :base-id="compareBase!"
      :compare-id="compareTarget!"
    />
  </PageFrame>
</template>

