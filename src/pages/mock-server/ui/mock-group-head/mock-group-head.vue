<script lang="ts" setup>
import { computed } from 'vue'
import type { MockService } from '@/entities/mock-server'
import { countOf } from '@/shared/lib/formats/count-text'
import { AppButton } from '@/shared/ui'

// The line over the rules of one import.
type Props = {
  group: string
  // stored rules in it
  size: number
  // methods of its spec, once the list was read
  total?: number
  // the known service it came from
  service?: MockService
}
const props = defineProps<Props>()
const emit = defineEmits<{ methods: [service: MockService, event: Event]; remove: [group: string] }>()

const count = computed(() =>
  props.total ? `${props.size} of ${countOf(props.total, 'method')}` : countOf(props.size, 'rule')
)
</script>

<template>
  <div class="mock-group-head">
    <b
      v-if="service"
      :title="group"
    >{{ service.name }}</b>
    <code
      v-else
      :title="group"
    >{{ group }}</code>
    <span class="mock-group-head__count">{{ count }}</span>
    <AppButton
      v-if="service"
      @click="emit('methods', service, $event)"
    >
      Methods <span class="sr-only">of {{ service.name }}</span>
    </AppButton>
    <AppButton
      icon="trash-bin"
      icon-only
      :label="`Delete group ${group}`"
      @click="emit('remove', group)"
    />
  </div>
</template>

<style lang="scss" scoped>
.mock-group-head {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  padding: 4px 14px;
  border-top: 1px solid var(--edge);

  b {
    color: var(--text);
    font-size: 12.5px;
    font-weight: 600;
  }

  code {
    @apply font-mono truncate;

    color: var(--text-2);
    font-size: 12px;
  }
}

.mock-group-head__count {
  flex: 1;
  color: var(--text-3);
  font-size: 12.5px;
  white-space: nowrap;
}
</style>
