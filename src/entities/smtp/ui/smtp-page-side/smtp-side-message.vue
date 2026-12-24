<script lang="ts" setup>
import { KeyValues, SectionCard, type KeyValue } from '@/shared/ui'

// A row with `to` is a link (the rule that answered); `code` keeps its spaces.
export type MessageRow = KeyValue & { to?: object; code?: boolean }

defineProps<{ rows: MessageRow[] }>()
</script>

<template>
  <SectionCard title="Message">
    <KeyValues
      :rows="rows"
      plain
    >
      <template #value="{ row }">
        <RouterLink
          v-if="(row as MessageRow).to"
          :to="(row as MessageRow).to!"
          class="mail-message__link"
        >
          {{ row.value }}
        </RouterLink>
        <pre
          v-else-if="(row as MessageRow).code"
          class="mail-message__code"
        >{{ row.value }}</pre>
        <template v-else>
          {{ row.value }}
        </template>
      </template>
    </KeyValues>
  </SectionCard>
</template>

<style lang="scss" scoped>
.mail-message__link {
  color: var(--link);

  &:hover {
    text-decoration: underline;
  }
}

.mail-message__code {
  @apply font-mono;

  font-size: 11.5px;
  white-space: pre-wrap;
}
</style>
