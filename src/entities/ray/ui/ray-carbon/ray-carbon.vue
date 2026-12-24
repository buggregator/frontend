<script lang="ts" setup>
import { computed } from 'vue'
import { KeyValues } from '@/shared/ui'
import type { RayContentCarbon } from '../../types'
import { RayBox } from '../ray-box'

const props = defineProps<{ carbon: RayContentCarbon }>()

const rows = computed(() => [
  { label: 'Date', value: props.carbon.formatted },
  { label: 'Zone', value: props.carbon.timezone },
  { label: 'Timestamp', value: props.carbon.timestamp }
])
</script>

<template>
  <RayBox>
    <KeyValues :rows="rows" />
  </RayBox>
</template>
