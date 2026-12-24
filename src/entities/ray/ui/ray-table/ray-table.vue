<script lang="ts" setup>
import { computed } from 'vue'
import { KeyValues, ValueDump } from '@/shared/ui'
import type { RayContentObject } from '../../types'
import { RayBox } from '../ray-box'

const props = defineProps<{ table: RayContentObject }>()

// Every key keeps its row, a value or not.
const rows = computed(() =>
  Object.entries(props.table.values || {}).map(([label, value]) => ({
    label,
    value: value === null || value === undefined ? '—' : value === '' ? '(empty)' : value
  }))
)
// An array or an object in a table comes as markup of the dumper.
const isDump = (value: unknown) => typeof value === 'string' && value.includes('sf-dump')
</script>

<template>
  <div class="ray-table">
    <p
      v-if="table.label"
      class="ray-table__label"
    >
      {{ table.label }}
    </p>
    <RayBox>
      <KeyValues :rows="rows">
        <template #value="{ row }">
          <ValueDump
            v-if="isDump(row.value)"
            class="ray-table__dump"
            :value="String(row.value)"
          />
          <template v-else>
            {{ row.value }}
          </template>
        </template>
      </KeyValues>
    </RayBox>
  </div>
</template>

<style lang="scss" scoped>
.ray-table__label {
  margin-bottom: 5px;
  color: var(--text-2);
  font-size: 13px;
  font-weight: 600;
}

.ray-table__dump :deep(.value-dump__html) {
  padding: 0;
  background: none;
}
</style>
