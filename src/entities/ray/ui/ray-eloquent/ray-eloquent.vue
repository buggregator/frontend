<script lang="ts" setup>
import { ValueDump } from '@/shared/ui'
import type { RayContentEloquent } from '../../types'
import { RayBox } from '../ray-box'

defineProps<{ content: RayContentEloquent }>()
</script>

<template>
  <RayBox :facts="[{ name: 'class', value: content.class_name }]">
    <ValueDump :value="content.attributes" />
  </RayBox>
</template>
