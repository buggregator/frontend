<script lang="ts" setup>
import { storeToRefs } from 'pinia'
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { typePageLink } from '@/shared/constants'
import { useEvents } from '@/shared/lib/use-events'
import { useSettingsStore } from '@/shared/stores'
import type { EventType } from '@/shared/types'
import { SegmentedControl } from '@/shared/ui'
import { dumpSourceOptions } from './dump-sources'

// «Source: Ray · VarDumper» on a dumps page, menu variant B (#9246).
const props = defineProps<{ type: string }>()

const { navVariant, availableEvents } = storeToRefs(useSettingsStore())
const { getItemsCount } = useEvents()
const router = useRouter()

const options = computed(() =>
  navVariant.value === 'b'
    ? dumpSourceOptions(props.type, availableEvents.value, (t) => getItemsCount.value(t))
    : []
)

const open = (type: EventType) => router.push(typePageLink(type))
</script>

<template>
  <SegmentedControl
    v-if="options.length"
    :model-value="(type as EventType)"
    :options="options"
    label="Source"
    size="sm"
    test-prefix="dump-source-"
    @update:model-value="open"
  />
</template>
