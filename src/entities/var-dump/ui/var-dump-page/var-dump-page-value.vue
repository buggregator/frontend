<script lang="ts" setup>
import { computed, ref } from 'vue'
import { AppButton, CopyButton, SectionCard, ValueDump } from '@/shared/ui'

type Props = {
  value: { value: string | number | boolean; type: string; language?: string }
  text: string
}

const props = defineProps<Props>()

const dump = ref<InstanceType<typeof ValueDump> | null>(null)
const hasFolded = computed(() => String(props.value.value).includes('sf-dump-compact'))
</script>

<template>
  <SectionCard
    title="Value"
    flush
  >
    <template #actions>
      <AppButton
        v-if="hasFolded"
        variant="quiet"
        icon="expand-all"
        data-test="var-dump-open-all"
        @click="dump?.openAll()"
      >
        Open all
      </AppButton>
      <CopyButton
        icon-only
        :text="text"
        label="Copy the value"
      />
    </template>
    <ValueDump
      ref="dump"
      v-bind="value"
    />
  </SectionCard>
</template>
