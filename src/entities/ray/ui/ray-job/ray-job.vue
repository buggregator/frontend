<script lang="ts" setup>
import type { RayContentJob } from '../../types'
import { RayBox } from '../ray-box'
import { RayDump } from '../ray-dump'

defineProps<{ content: RayContentJob }>()
</script>

<template>
  <RayBox :facts="[{ name: 'state', value: content.event_name }]">
    <RayDump :value="content.job" />
    <RayDump
      v-if="content.exception"
      :value="content.exception"
    />
  </RayBox>
</template>
