<script lang="ts" setup>
import type { RayFrame } from '../../types'
import { RayBox } from '../ray-box'
import { RayFile } from '../ray-file'

// ray()->caller(): the one line it was called from.
defineProps<{ frame: RayFrame }>()
</script>

<template>
  <RayBox>
    <RayFile :file="frame" />
  </RayBox>
</template>
