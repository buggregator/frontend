<script lang="ts" setup>
import { ValueDump } from '@/shared/ui'
import type { RayContentView } from '../../types'
import { RayBox } from '../ray-box'

defineProps<{ view: RayContentView }>()
</script>

<template>
  <RayBox :facts="[{ name: 'view', value: view.view_path_relative_to_project_root || view.view_path }]">
    <ValueDump :value="view.data" />
  </RayBox>
</template>
