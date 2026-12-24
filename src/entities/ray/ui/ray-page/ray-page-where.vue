<script lang="ts" setup>
import { EditorLink, KeyValues, SectionCard, type KeyValue } from '@/shared/ui'

defineProps<{ rows: KeyValue[]; link: string | null }>()
</script>

<template>
  <SectionCard title="Where it was called">
    <KeyValues
      :rows="rows"
      plain
    >
      <template #value="{ row }">
        <EditorLink
          v-if="row.label === 'File' && link"
          :href="link"
          class="ray-where__file"
        >{{ row.value }}</EditorLink>
        <template v-else>
          {{ row.value }}
        </template>
      </template>
    </KeyValues>
  </SectionCard>
</template>

<style lang="scss" scoped>
.ray-where__file {
  color: var(--link);

  &:hover {
    text-decoration: underline;
  }
}
</style>
