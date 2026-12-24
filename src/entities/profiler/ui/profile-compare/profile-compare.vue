<script lang="ts" setup>
import { computed, ref, watch } from 'vue'
import { useEvents } from '@/shared/lib/use-events'
import { EventTypes, type NormalizedEvent, type ServerEvent } from '@/shared/types'
import { AppButton, type EventSection, EventView, SkeletonLoader, StatusPanel } from '@/shared/ui'
import { type ProfileMetric, profileTraits, useProfiler } from '../../lib'
import type { DiffMetric } from '../../lib/profile-diff'
import type { Profiler, ProfilerComparison } from '../../types'
import ProfileCompareSides from './profile-compare-sides.vue'
import ProfileCompareTable from './profile-compare-table.vue'

type Props = {
  baseId: string
  compareId: string
}

const props = defineProps<Props>()
const emit = defineEmits<{ swap: []; other: [] }>()

const { compareProfiles, normalizeProfilerEvent } = useProfiler()
const { events } = useEvents()

const comparison = ref<ProfilerComparison>()
const profiles = ref<(NormalizedEvent<Profiler> | undefined)[]>([])
const isFailed = ref(false)

// Only what one of the two measured (#421). The totals tell it until the events
// are here. The server compares time, memory and the count.
const traits = computed(() => profiles.value.flatMap((event) => (event ? [profileTraits(event.payload)] : [])))
const isMeasured = (key: ProfileMetric & DiffMetric) =>
  traits.value.length
    ? traits.value.some(({ metrics }) => metrics.includes(key))
    : [comparison.value?.base_totals, comparison.value?.compare_totals].some((totals) => Number(totals?.[key]) > 0)
const metrics = computed(() => [
  ...(isMeasured('wt') ? [{ value: 'wt' as const, label: 'Time' }] : []),
  ...(isMeasured('mu') ? [{ value: 'mu' as const, label: 'Memory' }] : []),
  { value: 'ct' as const, label: traits.value[0]?.countLabel ?? 'Calls' }
])
const picked = ref<DiffMetric>()
const metric = computed<DiffMetric>(() => (metrics.value.find(({ value }) => value === picked.value) ?? metrics.value[0]).value)

// Which profiles these are is a help, not a must: without it their ids stand there.
const eventOf = async (id: string) => {
  const event = await events?.getItem(id).catch(() => null)
  return event ? normalizeProfilerEvent(event as ServerEvent<Profiler>) : undefined
}

let requests = 0
const load = async () => {
  const run = ++requests
  const { baseId, compareId } = props
  isFailed.value = false
  comparison.value = undefined
  profiles.value = []
  Promise.all([baseId, compareId].map(eventOf)).then((found) => {
    if (run === requests) profiles.value = found
  })
  try {
    const reply = await compareProfiles(baseId, compareId)
    if (run !== requests) return
    if (!Array.isArray(reply?.functions)) throw new Error('Unexpected answer from the server')
    comparison.value = reply
  } catch {
    if (run === requests) isFailed.value = true
  }
}
watch(() => [props.baseId, props.compareId], load, { immediate: true })

const title = computed(() => {
  const [before, after] = [comparison.value?.base_totals?.wt, comparison.value?.compare_totals?.wt]
  if (!before || !after || before === after) return 'What changed'
  return after > before ? 'What became slower' : 'What became faster'
})

const sections = computed<EventSection[]>(() => {
  if (isFailed.value) {
    const said = { tone: 'error', title: 'Could not compare the profiles', text: 'One of them may be deleted.', actionLabel: 'Try again', onAction: load }
    return [{ id: 'failed', label: 'Failed', component: StatusPanel, props: said, place: 'top' }]
  }
  if (!comparison.value) return [{ id: 'loading', label: 'Loading', component: SkeletonLoader, props: { variant: 'text' }, place: 'top' }]
  const { base_totals: before, compare_totals: after } = comparison.value
  return [
    {
      id: 'sides',
      label: 'Profiles',
      component: ProfileCompareSides,
      props: {
        before: { id: props.baseId, event: profiles.value[0], totals: before },
        after: { id: props.compareId, event: profiles.value[1], totals: after },
        metric: metric.value
      },
      place: 'top'
    },
    {
      id: 'functions',
      label: 'Functions',
      component: ProfileCompareTable,
      props: {
        comparison: comparison.value,
        metric: metric.value,
        metrics: metrics.value,
        'onUpdate:metric': (value: DiffMetric) => (picked.value = value)
      },
      place: 'top'
    }
  ]
})
</script>

<template>
  <EventView
    :type="EventTypes.Profiler"
    :title="title"
    :sections="sections"
  >
    <template #facts>
      <AppButton
        icon="replay"
        data-test="compare-swap"
        @click="emit('swap')"
      >
        Swap
      </AppButton>
      <AppButton
        icon="profiler"
        data-test="compare-other"
        @click="emit('other')"
      >
        Other profile
      </AppButton>
    </template>
  </EventView>
</template>
