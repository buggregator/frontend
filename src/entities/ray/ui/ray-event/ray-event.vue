<script lang="ts" setup>
import { computed } from 'vue'
import type { RayContentEvent } from '../../types'
import { RayBox } from '../ray-box'
import { RayDump } from '../ray-dump'

const props = defineProps<{ content: RayContentEvent }>()

const dumps = computed(() =>
  [
    props.content.class_based_event ? props.content.event : '',
    props.content.payload
  ].filter(Boolean)
)
</script>

<template>
  <RayBox :facts="dumps.length ? [{ name: 'event', value: content.name }] : []">
    <RayDump
      v-for="(dump, i) in dumps"
      :key="i"
      :value="dump"
    />
    <p
      v-if="!dumps.length"
      class="ray-event__name"
    >
      {{ content.name }}
    </p>
  </RayBox>
</template>

<style lang="scss" scoped>
.ray-event__name {
  @apply font-mono;

  padding: 8px 14px;
  overflow-wrap: anywhere;
}
</style>
