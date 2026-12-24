<script lang="ts" setup>
import type { RayContentEloquent } from '../../types'
import { RayBox } from '../ray-box'
import { RayDump } from '../ray-dump'

defineProps<{ content: RayContentEloquent }>()
</script>

<template>
  <RayBox :facts="[{ name: 'class', value: content.class_name }]">
    <RayDump :value="content.attributes" />
  </RayBox>
</template>
