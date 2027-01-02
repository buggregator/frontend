<script lang="ts" setup>
import { computed, ref } from 'vue'
import { plainCountOf } from '@/shared/lib/formats/count-text'
import { CodeSnippet, SegmentedControl } from '@/shared/ui'
import { wireBytes } from '../../lib/wire-bytes'

// Bytes that went over a port: as text when they are text, or as hex. Drawn as
// text only, whatever a sender put there.
type Props = {
  // In base64, as the server gives them.
  bytes?: string
  // What they are, for a screen reader: «Reply».
  label: string
  maxHeight?: string
}
const props = withDefaults(defineProps<Props>(), { bytes: '', maxHeight: '40vh' })

const VIEWS = [
  { value: 'text' as const, label: 'Text' },
  { value: 'hex' as const, label: 'Hex' }
]
const wire = computed(() => wireBytes(props.bytes))
const picked = ref<'text' | 'hex'>('text')
const view = computed(() => (wire.value.text === null ? 'hex' : picked.value))
</script>

<template>
  <div
    class="wire-view"
    data-test="wire-view"
  >
    <div class="wire-view__bar">
      <span>{{ plainCountOf(wire.size, 'byte')
      }}<template v-if="wire.isCut">, the first 16 KB shown</template></span>
      <SegmentedControl
        v-if="wire.size && wire.text !== null"
        v-model="picked"
        :options="VIEWS"
        :label="`${label}: show as`"
        size="sm"
        test-prefix="wire-"
      />
      <span v-else-if="wire.size">not text, shown as hex</span>
    </div>
    <CodeSnippet
      v-if="wire.size"
      :code="view === 'hex' ? wire.hex : (wire.text ?? '')"
      :wrap="view === 'text'"
      :max-height="maxHeight"
    />
  </div>
</template>

<style lang="scss" scoped>
.wire-view__bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 4px 12px;
  min-height: 36px;
  color: var(--text-3);
  font-size: 12.5px;
}
</style>
