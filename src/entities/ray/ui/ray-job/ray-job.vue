<script lang="ts" setup>
import { ValueDump } from '@/shared/ui'
import type { RayContentJob } from '../../types'
import { RayBox } from '../ray-box'

defineProps<{ content: RayContentJob }>()
</script>

<template>
  <RayBox :facts="[{ name: 'state', value: content.event_name }]">
    <ValueDump :value="content.job" />
    <ValueDump
      v-if="content.exception"
      :value="content.exception"
    />
  </RayBox>
</template>
