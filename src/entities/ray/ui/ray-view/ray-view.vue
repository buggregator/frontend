<script lang="ts" setup>
import type { RayContentView } from '../../types'
import { RayBox } from '../ray-box'
import { RayDump } from '../ray-dump'

defineProps<{ view: RayContentView }>()
</script>

<template>
  <RayBox :facts="[{ name: 'view', value: view.view_path_relative_to_project_root || view.view_path }]">
    <RayDump :value="view.data" />
  </RayBox>
</template>
