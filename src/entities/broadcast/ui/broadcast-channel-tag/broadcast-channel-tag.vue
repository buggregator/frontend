<script lang="ts" setup>
import { computed } from 'vue'
import { channelKind, channelKindLabel, channelShortName } from '../../lib/payload'

// A channel as text, not colour: its kind («private», «#» for public), then
// the name without the prefix the kind says.
const props = defineProps<{ channel: string }>()

const kind = computed(() => channelKind(props.channel))
</script>

<template>
  <span
    class="bc-tag"
    :title="channel"
  >
    <span class="bc-tag__kind">{{ channelKindLabel(kind) }}</span>
    <span class="bc-tag__name">{{ channelShortName(channel) }}</span>
  </span>
</template>

<style lang="scss" scoped>
.bc-tag {
  @apply font-mono;

  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
  max-width: 100%;
  color: var(--text);
  font-size: 12px;
  line-height: 18px;
  white-space: nowrap;
}

.bc-tag__kind {
  flex: none;
  color: var(--text-3);
}

.bc-tag__name {
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>
