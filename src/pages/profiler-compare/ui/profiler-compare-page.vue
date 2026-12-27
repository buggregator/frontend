<script lang="ts" setup>
import { useTitle } from '@vueuse/core'
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { PageFrame } from '@/widgets/ui'
import { comparedIds, compareRoute, ProfileCompare, useProfilerCompare } from '@/entities/profiler'
import { RouteName } from '@/shared/types'
import { AppButton } from '@/shared/ui'

const route = useRoute()
const router = useRouter()
const { reset, pickOther } = useProfilerCompare()
const ids = computed(() => comparedIds(route.query))
const list = { name: RouteName.EventList, params: { type: 'profiler' } }

useTitle('Profile Comparison | Buggregator')

const onClear = () => {
  reset()
  router.push(list)
}

const onOther = (base: string) => {
  pickOther(base)
  router.push(list)
}

// Two are here: the pick is over, also after «Other profile» and Back.
if (ids.value) reset()
// An address without two profiles: nothing to compare. Back must not lead here again.
else router.replace(list)

const crumbs = [{ label: 'Profiler', to: list }]
</script>

<template>
  <PageFrame
    title="Comparison"
    heading="Profile comparison"
    :crumbs="crumbs"
  >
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
      v-if="ids"
      :base-id="ids.base"
      :compare-id="ids.compare"
      @swap="router.replace(compareRoute(ids.compare, ids.base))"
      @other="onOther(ids.base)"
    />
  </PageFrame>
</template>

