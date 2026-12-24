<script lang="ts" setup>
import { computed } from 'vue'
import { CodeSnippet, ValueDump } from '@/shared/ui'
import { RayBox } from '../ray-box'

const props = defineProps<{ log: string | number }>()

const isVisible = computed(() => props.log !== undefined && props.log !== null)
const isSfDump = computed(() => typeof props.log === 'string' && props.log.includes('sf-dump'))
</script>

<template>
  <RayBox v-if="isVisible">
    <p
      v-if="log === ''"
      class="ray-log-empty"
    >
      empty string
    </p>
    <ValueDump
      v-else-if="isSfDump"
      :value="String(log)"
    />
    <CodeSnippet
      v-else
      :code="String(log)"
    />
  </RayBox>
</template>

<style lang="scss" scoped>
.ray-log-empty {
  padding: 8px 14px;
  color: var(--text-3);
  font-size: 12px;
  font-style: italic;
}
</style>
