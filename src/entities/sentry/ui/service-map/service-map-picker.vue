<script lang="ts" setup>
import { computed } from 'vue'
import { SelectField } from '@/shared/ui'
import type { MapNode } from '../../lib/service-map/service-map-model'

// «Service: All services» (#6540, like Zipkin's picker): picking a service is
// the same as clicking it on the map.

type Props = { nodes: MapNode[]; selected: string | null }

const props = defineProps<Props>()
const emit = defineEmits<{ pick: [id: string | null] }>()

const options = computed(() => [
  { value: '', label: 'All services' },
  ...[...props.nodes]
    .sort((a, b) => Number(a.external) - Number(b.external) || b.inCount - a.inCount || a.label.localeCompare(b.label))
    .map((n) => ({ value: n.id, label: n.label, count: n.inCount }))
])
</script>

<template>
  <div>
    <SelectField
      label="Service"
      mono
      :options="options"
      :model-value="selected ?? ''"
      data-test="svc-picker"
      @update:model-value="emit('pick', $event || null)"
    />
  </div>
</template>
