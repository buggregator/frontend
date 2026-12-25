<script lang="ts" setup>
import { CodeSnippet, ValueDump } from '@/shared/ui'
import { RayBox } from '../ray-box'

// Everything one ray(…) was given, a box for each.
defineProps<{ values?: unknown[] }>()

const isSfDump = (value: unknown) => typeof value === 'string' && value.includes('sf-dump')
// Some clients send plain JSON in place of a dump.
const textOf = (value: unknown) =>
  typeof value === 'object' ? JSON.stringify(value, null, 2) : String(value)
</script>

<template>
  <div class="ray-log">
    <RayBox
      v-for="(value, i) in values"
      :key="i"
    >
      <p
        v-if="value === ''"
        class="ray-log__empty"
      >
        empty string
      </p>
      <ValueDump
        v-else-if="isSfDump(value)"
        :value="String(value)"
      />
      <CodeSnippet
        v-else
        :code="textOf(value)"
      />
    </RayBox>
  </div>
</template>

<style lang="scss" scoped>
.ray-log {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 8px;
}

.ray-log__empty {
  padding: 8px 14px;
  color: var(--text-3);
  font-size: 12px;
  font-style: italic;
}
</style>
